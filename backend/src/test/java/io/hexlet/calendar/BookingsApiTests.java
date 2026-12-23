package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import java.time.OffsetDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

/** Booking rules. The clock stands at Wednesday 23 December 2026, 08:00 in Minsk. */
class BookingsApiTests extends ApiTest {

  private static final String PATH = "/api/bookings";
  private static final String UPCOMING = PATH + "/upcoming";
  private static final String THURSDAY = "2026-12-24";

  @BeforeEach
  void createEventTypes() throws Exception {
    createEventType("half-hour", 30);
    createEventType("three-quarters", 45);
    createEventType("hour", 60);
  }

  @Test
  void createdBookingHasEverythingForTheConfirmation() throws Exception {
    var response =
        post(
            PATH,
            """
            {"eventTypeId": "half-hour", "startsAt": "2026-12-24T10:00:00+03:00",
             "guestName": "  Анна Иванова ", "guestEmail": " Anna@Example.com "}\
            """);

    assertThat(response.statusCode()).isEqualTo(201);
    assertThat(json(response))
        .isEqualTo(
            json(
                """
                {"eventType": {"id": "half-hour", "name": "Звонок", "durationMinutes": 30},
                 "startsAt": "2026-12-24T10:00:00+03:00", "endsAt": "2026-12-24T10:30:00+03:00",
                 "timeZone": "Europe/Minsk",
                 "guestName": "Анна Иванова", "guestEmail": "Anna@Example.com"}\
                """));
  }

  @Test
  void overlappingSlotsDisappearForEveryEventType() throws Exception {
    assertCreated(book("three-quarters", at("09:45")));

    // Taken 09:45-10:30: neighbours that only touch it stay.
    assertThat(starts(slots("half-hour"), THURSDAY))
        .startsWith("09:00", "09:15", "10:30", "10:45")
        .hasSize(35 - 4);
    assertThat(starts(slots("hour"), THURSDAY)).startsWith("10:30");
    assertThat(starts(slots("half-hour"), "2026-12-25")).hasSize(35);
  }

  @ParameterizedTest
  @CsvSource({
    "half-hour, 09:30", // its end overlaps
    "half-hour, 09:45", // starts together
    "half-hour, 10:00", // inside
    "half-hour, 10:15", // its start overlaps
    "hour, 09:30", // covers the whole booking
    "three-quarters, 09:45" // the same time and event type, but another guest
  })
  void overlappingBookingIsRejected(String eventTypeId, String time) throws Exception {
    assertCreated(
        post(PATH, booking(Map.of("eventTypeId", "three-quarters", "startsAt", at("09:45")))));

    var response =
        post(
            PATH,
            booking(
                Map.of(
                    "eventTypeId",
                    eventTypeId,
                    "startsAt",
                    at(time),
                    "guestName",
                    "Борис",
                    "guestEmail",
                    "boris@example.com")));

    assertConflict(response, "slot-taken", "Это время только что заняли. Выберите другое");
    assertThat(response.body()).doesNotContain("Анна", "anna", "three-quarters");
  }

  /**
   * The example from the course: an hour from 10:00, then half an hour of another type at 10:30.
   */
  @Test
  void halfHourInsideAnHourOfAnotherEventTypeIsRejected() throws Exception {
    assertCreated(book("hour", at("10:00")));

    assertConflict(
        book("half-hour", at("10:30")),
        "slot-taken",
        "Это время только что заняли. Выберите другое");
  }

  @Test
  void bookingsMayTouch() throws Exception {
    assertCreated(book("three-quarters", at("09:45")));

    assertCreated(book("half-hour", at("09:15")));
    assertCreated(book("hour", at("10:30")));
  }

  @Test
  void exactRepeatReturnsTheSameBookingEvenAfterItsStart() throws Exception {
    var request = booking(Map.of());
    var created = post(PATH, request);
    assertCreated(created);

    var repeated = post(PATH, request);
    assertThat(repeated.statusCode()).isEqualTo(200);
    assertThat(json(repeated)).isEqualTo(json(created));

    // The same moment and guest, written differently.
    var rewritten =
        post(
            PATH,
            booking(Map.of("startsAt", "2026-12-24T07:00:00Z", "guestName", " Анна Иванова ")));
    assertThat(rewritten.statusCode()).isEqualTo(200);
    assertThat(json(rewritten)).isEqualTo(json(created));

    clock.moveTo("2026-12-24T10:10:00+03:00");
    assertThat(post(PATH, request).statusCode()).isEqualTo(200);
    clock.moveTo("2026-12-25T10:10:00+03:00");
    assertThat(post(PATH, request).statusCode()).isEqualTo(200);
  }

  @ParameterizedTest
  @CsvSource({
    "guestEmail, Anna@example.com",
    "guestName, Анна Петрова",
    "eventTypeId, three-quarters"
  })
  void repeatWithAnyDifferenceIsAConflict(String field, String value) throws Exception {
    assertCreated(post(PATH, booking(Map.of())));

    assertConflict(
        post(PATH, booking(Map.of(field, value))),
        "slot-taken",
        "Это время только что заняли. Выберите другое");
  }

  @Test
  void slotCanBeBookedUntilTheMomentItStarts() throws Exception {
    clock.moveTo("2026-12-24T09:59:59+03:00");
    assertCreated(book("half-hour", at("10:00")));

    clock.moveTo("2026-12-24T11:00:00+03:00");
    assertStarted(book("half-hour", at("11:00")));
  }

  @Test
  void takenTimeThatHasStartedIsReportedAsStarted() throws Exception {
    assertCreated(book("half-hour", at("10:00")));
    clock.moveTo("2026-12-24T10:00:00+03:00");

    assertStarted(post(PATH, booking(Map.of("guestEmail", "boris@example.com"))));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "2026-12-23T07:07:00+03:00", // also outside of the grid and working hours
        "2026-12-20T10:00:00+03:00", // also a weekend and outside of the window
        "1999-01-01T00:00:00Z"
      })
  void pastTimeIsReportedBeforeOtherProblemsWithTheStart(String startsAt) throws Exception {
    assertStarted(book("half-hour", startsAt));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "2026-12-24T10:07:00+03:00", // outside of the grid
        "2026-12-24T10:00:30+03:00",
        "2026-12-24T08:45:00+03:00", // before working hours
        "2026-12-24T17:45:00+03:00", // would end after working hours
        "2026-12-26T10:00:00+03:00", // a weekend
        "2027-01-06T10:00:00+03:00" // the 15th day
      })
  void startOutsideOfSlotsIsAFieldError(String startsAt) throws Exception {
    assertThat(fieldErrors(book("half-hour", startsAt)))
        .isEqualTo(Map.of("startsAt", "На это время записаться нельзя, выберите другое"));
  }

  @Test
  void lastSlotOfTheWindowCanBeBooked() throws Exception {
    assertCreated(book("half-hour", "2027-01-05T17:30:00+03:00"));
  }

  @Test
  void startOutsideOfTheGridIsAFieldErrorEvenWhenTheTimeIsTaken() throws Exception {
    assertCreated(book("half-hour", at("10:00")));

    assertThat(fieldErrors(book("half-hour", at("10:07")))).containsOnlyKeys("startsAt");
  }

  @Test
  void unknownEventTypeIsNotFound() throws Exception {
    var response = book("no-such-type", "1999-01-01T00:00:00Z");

    assertProblem(response, 404);
    assertThat(json(response).path("code").asString()).isEqualTo("event-type-not-found");
  }

  @Test
  void allInvalidFieldsAreReportedAtOnceAndFirst() throws Exception {
    var response =
        post(
            PATH,
            booking(
                Map.of(
                    "eventTypeId", "No Such Type",
                    "startsAt", "1999-01-01T00:00:00Z",
                    "guestName", " \u00a0 ",
                    "guestEmail", "anna")));

    assertThat(fieldErrors(response))
        .isEqualTo(
            Map.of(
                "eventTypeId",
                "Неверный id типа встречи",
                "guestName",
                "Введите имя: одна строка, не больше 100 символов",
                "guestEmail",
                "Введите email вида name@example.com, не больше 254 символов"));
  }

  @Test
  void requiredFieldsAreReportedWhenMissing() throws Exception {
    assertThat(fieldErrors(post(PATH, "{}")))
        .containsOnlyKeys("eventTypeId", "startsAt", "guestName", "guestEmail")
        .containsEntry("startsAt", "Выберите время");
  }

  @ParameterizedTest
  @ValueSource(strings = {"завтра", "2026-12-24T10:00:00", "2026-12-24"})
  void startWithoutADateTimeOrOffsetIsAFieldError(String startsAt) throws Exception {
    assertThat(fieldErrors(book("half-hour", startsAt)))
        .isEqualTo(Map.of("startsAt", "Укажите дату и время со смещением"));
  }

  /** The first two are 24 December 2026, 10:00 in Minsk, a free slot, in Unix time. */
  @ParameterizedTest
  @ValueSource(
      strings = {
        "1798095600",
        "1798095600.0",
        "\"1798095600\"",
        "1e400",
        "0",
        "true",
        "[\"2026-12-24T10:00:00+03:00\"]",
        "[2026, 12, 24, 10, 0]",
        "{\"value\": \"2026-12-24T10:00:00+03:00\"}"
      })
  void startThatIsNotAnIsoStringIsAFieldError(String startsAt) throws Exception {
    var body =
        """
        {"eventTypeId": "half-hour", "startsAt": %s,
         "guestName": "Анна Иванова", "guestEmail": "anna@example.com"}\
        """
            .formatted(startsAt);

    var response = post(PATH, body);

    assertThat(fieldErrors(response))
        .isEqualTo(Map.of("startsAt", "Укажите дату и время со смещением"));
    assertThat(json(response).path("code").asString()).isEqualTo("validation-failed");
  }

  @ParameterizedTest
  @CsvSource({
    "eventTypeId, Неверный id типа встречи",
    "guestName, 'Введите имя: одна строка, не больше 100 символов'",
    "guestEmail, 'Введите email вида name@example.com, не больше 254 символов'",
    "guestTopic, 'Тема должна быть текстом'"
  })
  void textThatIsNotAStringIsReportedAtTheField(String field, String message) throws Exception {
    for (Object value : List.of(5, 1.5, true)) {
      assertThat(fieldErrors(post(PATH, booking(Map.of(field, value)))))
          .as("%s = %s", field, value)
          .isEqualTo(Map.of(field, message));
    }
  }

  @ParameterizedTest
  @ValueSource(strings = {"a@b", "a b@c.d", "@b.c", "a@@b.c", "a@b.", "a@.c ", "a\u00a0b@c.d"})
  void malformedEmailIsRejected(String email) throws Exception {
    assertThat(fieldErrors(post(PATH, booking(Map.of("guestEmail", email)))))
        .containsOnlyKeys("guestEmail");
  }

  @Test
  void lengthsOfGuestDetailsAreLimited() throws Exception {
    var email = "a".repeat(242) + "@example.com";
    assertThat(email).hasSize(254);

    var tooLong = Map.<String, Object>of("guestName", "я".repeat(101), "guestEmail", "a" + email);
    assertThat(fieldErrors(post(PATH, booking(tooLong))))
        .containsOnlyKeys("guestName", "guestEmail");
    assertThat(fieldErrors(post(PATH, booking(Map.of("guestName", "Две\nстроки")))))
        .containsOnlyKeys("guestName");

    assertCreated(post(PATH, booking(Map.of("guestName", "я".repeat(100), "guestEmail", email))));
  }

  @Test
  void topicIsTrimmedStoredAndShownInUpcoming() throws Exception {
    var created = post(PATH, booking(Map.of("guestTopic", "  Обсудить проект\nи сроки  ")));

    assertCreated(created);
    assertThat(json(created).path("guestTopic").asString()).isEqualTo("Обсудить проект\nи сроки");
    assertThat(json(get(UPCOMING)).path("bookings").path(0).path("guestTopic").asString())
        .isEqualTo("Обсудить проект\nи сроки");
  }

  @Test
  void blankTopicIsNotStored() throws Exception {
    var blanks = List.of("", "   ", "\n", " \n ");
    var starts = List.of("10:00", "10:30", "11:00", "11:30");
    for (int index = 0; index < blanks.size(); index++) {
      var response =
          post(
              PATH,
              booking(
                  Map.of(
                      "startsAt", at(starts.get(index)),
                      "guestTopic", blanks.get(index),
                      "guestEmail", "guest-" + index + "@example.com")));

      assertCreated(response);
      assertThat(response.body()).doesNotContain("guestTopic");
    }
  }

  @Test
  void topicOfTheMaximumLengthWithLineBreaksIsAccepted() throws Exception {
    var topic = "я".repeat(250) + "\n" + "б".repeat(249);
    assertThat(topic).hasSize(500);

    var response = post(PATH, booking(Map.of("guestTopic", topic)));

    assertCreated(response);
    assertThat(json(response).path("guestTopic").asString()).isEqualTo(topic);
  }

  @Test
  void topicOverTheLimitIsAFieldError() throws Exception {
    assertThat(fieldErrors(post(PATH, booking(Map.of("guestTopic", "я".repeat(501))))))
        .isEqualTo(Map.of("guestTopic", "Не больше 500 символов"));
  }

  @Test
  void theSameRequestWithAnotherTopicIsAConflict() throws Exception {
    assertCreated(post(PATH, booking(Map.of("guestTopic", "Первая тема"))));

    // The same request with the topic written differently is still an exact repeat.
    var repeated = post(PATH, booking(Map.of("guestTopic", "  Первая тема  ")));
    assertThat(repeated.statusCode()).isEqualTo(200);

    assertConflict(
        post(PATH, booking(Map.of("guestTopic", "Другая тема"))),
        "slot-taken",
        "Это время только что заняли. Выберите другое");
  }

  @Test
  void repeatWithoutATopicReturnsTheSameBooking() throws Exception {
    var request = booking(Map.of());
    var created = post(PATH, request);
    assertCreated(created);

    var repeated = post(PATH, request);
    assertThat(repeated.statusCode()).isEqualTo(200);
    assertThat(json(repeated)).isEqualTo(json(created));
  }

  @Test
  void upcomingBookingsAreSortedByStart() throws Exception {
    assertThat(json(get(UPCOMING)))
        .isEqualTo(json("{\"timeZone\": \"Europe/Minsk\", \"bookings\": []}"));

    assertCreated(book("half-hour", "2026-12-25T09:00:00+03:00"));
    assertCreated(book("hour", at("15:00")));
    assertCreated(book("half-hour", "2026-12-24T07:00:00Z"));

    assertThat(upcomingStarts())
        .containsExactly(at("10:00"), at("15:00"), "2026-12-25T09:00:00+03:00");
    assertThat(json(get(UPCOMING)).path("bookings").path(0))
        .isEqualTo(
            json(
                """
                {"eventType": {"id": "half-hour", "name": "Звонок", "durationMinutes": 30},
                 "startsAt": "2026-12-24T10:00:00+03:00", "endsAt": "2026-12-24T10:30:00+03:00",
                 "guestName": "Анна Иванова", "guestEmail": "anna@example.com"}\
                """));
  }

  @Test
  void bookingIsUpcomingUntilTheVeryMomentItEnds() throws Exception {
    assertCreated(book("half-hour", at("10:00")));
    assertCreated(book("half-hour", at("10:30")));

    clock.moveTo("2026-12-24T10:29:59.999+03:00");
    assertThat(upcomingStarts()).containsExactly(at("10:00"), at("10:30"));

    clock.moveTo("2026-12-24T10:30:00+03:00");
    assertThat(upcomingStarts()).containsExactly(at("10:30"));

    clock.moveTo("2026-12-24T11:00:00+03:00");
    assertThat(upcomingStarts()).isEmpty();
  }

  /**
   * Guests with different emails ask for overlapping time of different event types at once. All six
   * requests of a round overlap each other, so exactly one of them must win.
   */
  @Test
  void onlyOneOfSimultaneousOverlappingBookingsIsCreated() throws Exception {
    int rounds = 0;
    try (var executor = Executors.newFixedThreadPool(6)) {
      for (int day : List.of(24, 25, 28, 29, 30, 31)) {
        var morning = OffsetDateTime.parse("2026-12-%dT09:00:00+03:00".formatted(day));
        for (int minutes = 0; minutes + 75 <= 540; minutes += 75) {
          var early = morning.plusMinutes(minutes).toString();
          var late = morning.plusMinutes(minutes + 15).toString();
          var barrier = new CyclicBarrier(6);
          List<Callable<HttpResponse<String>>> guests = new ArrayList<>();
          for (var start : List.of(early, late)) {
            for (var type : List.of("half-hour", "three-quarters", "hour")) {
              var email = "guest-%d@example.com".formatted(guests.size());
              var body =
                  booking(Map.of("eventTypeId", type, "startsAt", start, "guestEmail", email));
              guests.add(() -> {
                barrier.await();
                return post(PATH, body);
              });
            }
          }

          int created = 0;
          for (var answer : executor.invokeAll(guests)) {
            var response = answer.get();
            if (response.statusCode() == 201) {
              created++;
            } else {
              assertThat(json(response).path("code").asString()).isEqualTo("slot-taken");
            }
          }
          assertThat(created).as("bookings created around %s", early).isEqualTo(1);
          rounds++;
          var upcoming = upcomingStarts();
          assertThat(upcoming)
              .filteredOn(start -> {
                var moment = OffsetDateTime.parse(start);
                return moment.isEqual(OffsetDateTime.parse(early))
                    || moment.isEqual(OffsetDateTime.parse(late));
              })
              .hasSize(1);
          assertThat(upcoming).hasSize(rounds);
        }
      }
    }
    assertThat(rounds).isEqualTo(42);
  }

  private List<String> upcomingStarts() throws Exception {
    var response = get(UPCOMING);
    assertThat(response.statusCode()).isEqualTo(200);
    var result = new ArrayList<String>();
    for (var booking : json(response).path("bookings")) {
      result.add(booking.path("startsAt").asString());
    }
    return result;
  }

  private static String at(String time) {
    return THURSDAY + "T" + time + ":00+03:00";
  }

  private HttpResponse<String> book(String eventTypeId, String startsAt) throws Exception {
    return post(PATH, booking(Map.of("eventTypeId", eventTypeId, "startsAt", startsAt)));
  }

  /** A valid request of Anna for 24 December, 10:00, with some fields replaced. */
  private static String booking(Map<String, Object> changes) {
    Map<String, Object> fields =
        new TreeMap<>(
            Map.of(
                "eventTypeId", "half-hour",
                "startsAt", at("10:00"),
                "guestName", "Анна Иванова",
                "guestEmail", "anna@example.com"));
    fields.putAll(changes);
    return new JsonMapper().writeValueAsString(fields);
  }

  private static void assertCreated(HttpResponse<String> response) {
    assertThat(response.statusCode()).as(response.body()).isEqualTo(201);
  }

  private static void assertStarted(HttpResponse<String> response) {
    assertConflict(response, "slot-started", "Это время уже прошло, выберите другое");
  }

  private static void assertConflict(HttpResponse<String> response, String code, String detail) {
    assertProblem(response, 409);
    assertThat(json(response).path("code").asString()).isEqualTo(code);
    assertThat(json(response).path("detail").asString()).isEqualTo(detail);
  }
}
