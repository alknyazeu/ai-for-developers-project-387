package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.JsonNode;

/** Free slots with the default settings: Europe/Minsk, Monday to Friday, 09:00-18:00. */
class SlotsApiTests extends ApiTest {

  @BeforeEach
  void createEventTypes() throws Exception {
    createEventType("half-hour", 30);
    createEventType("three-quarters", 45);
    createEventType("whole-day", 540);
  }

  @Test
  void answerHasTheEventTypeTheTimeZoneAnd14Days() throws Exception {
    var response = get("/api/event-types/half-hour/slots");

    assertThat(response.statusCode()).isEqualTo(200);
    var body = json(response);
    assertThat(body.path("eventType"))
        .isEqualTo(json("{\"id\": \"half-hour\", \"name\": \"Звонок\", \"durationMinutes\": 30}"));
    assertThat(body.path("timeZone").asString()).isEqualTo("Europe/Minsk");
    assertThat(dates(body))
        .containsExactly(
            "2026-12-23",
            "2026-12-24",
            "2026-12-25",
            "2026-12-26",
            "2026-12-27",
            "2026-12-28",
            "2026-12-29",
            "2026-12-30",
            "2026-12-31",
            "2027-01-01",
            "2027-01-02",
            "2027-01-03",
            "2027-01-04",
            "2027-01-05");
    assertThat(body.path("days").get(0).path("slots").get(0))
        .isEqualTo(
            json(
                """
                {"startsAt": "2026-12-23T09:00:00+03:00",
                 "endsAt": "2026-12-23T09:30:00+03:00"}\
                """));
  }

  @Test
  void slotsStartEvery15MinutesAndFitIntoWorkingHours() throws Exception {
    var halfHour = starts(slots("half-hour"), "2026-12-24");
    assertThat(halfHour).hasSize(35).startsWith("09:00", "09:15", "09:30").endsWith("17:30");

    var threeQuarters = starts(slots("three-quarters"), "2026-12-24");
    assertThat(threeQuarters).hasSize(34).startsWith("09:00", "09:15").endsWith("17:15");

    assertThat(starts(slots("whole-day"), "2026-12-24")).containsExactly("09:00");
  }

  @Test
  void weekendHasNoSlots() throws Exception {
    var body = slots("half-hour");

    var emptyDays = new ArrayList<String>();
    for (var date : dates(body)) {
      if (starts(body, date).isEmpty()) {
        emptyDays.add(date);
      }
    }
    assertThat(emptyDays).containsExactly("2026-12-26", "2026-12-27", "2027-01-02", "2027-01-03");
  }

  @Test
  void slotIsOfferedUntilTheMomentItStarts() throws Exception {
    clock.moveTo("2026-12-23T09:59:59+03:00");
    assertThat(starts(slots("half-hour"), "2026-12-23")).startsWith("10:00", "10:15");

    clock.moveTo("2026-12-23T10:00:00+03:00");
    assertThat(starts(slots("half-hour"), "2026-12-23")).startsWith("10:15", "10:30");
  }

  @Test
  void todayStaysInTheWindowWhenItsSlotsAreOver() throws Exception {
    clock.moveTo("2026-12-23T17:30:00+03:00");

    var body = slots("half-hour");

    assertThat(dates(body)).hasSize(14).startsWith("2026-12-23");
    assertThat(starts(body, "2026-12-23")).isEmpty();
  }

  @Test
  void windowMovesAtMidnightOfTheOwner() throws Exception {
    // 20:59:59 and 21:00 in UTC: the date in UTC does not change.
    clock.moveTo("2026-12-23T23:59:59+03:00");
    assertThat(dates(slots("half-hour"))).startsWith("2026-12-23").endsWith("2027-01-05");

    clock.moveTo("2026-12-24T00:00:00+03:00");
    var body = slots("half-hour");
    assertThat(dates(body)).startsWith("2026-12-24").endsWith("2027-01-06");
    // The new last day opens as a whole.
    assertThat(starts(body, "2027-01-06")).hasSize(35);
  }

  @ParameterizedTest
  @ValueSource(strings = {"no-such-type", "a%2Fb"})
  void unknownEventTypeIsNotFound(String id) throws Exception {
    var response = get("/api/event-types/" + id + "/slots");

    assertProblem(response, 404);
    assertThat(json(response).path("code").asString()).isEqualTo("event-type-not-found");
    assertThat(json(response).path("detail").asString()).isEqualTo("Такого типа встречи нет");
  }

  private static List<String> dates(JsonNode body) {
    var result = new ArrayList<String>();
    for (var day : body.path("days")) {
      result.add(LocalDate.parse(day.path("date").asString()).toString());
    }
    return result;
  }
}
