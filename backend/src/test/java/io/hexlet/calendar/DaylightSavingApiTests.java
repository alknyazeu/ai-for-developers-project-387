package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

/** Berlin moves its clocks forward on 28 March 2027; Minsk never does. */
@TestPropertySource(properties = "OWNER_TIME_ZONE=Europe/Berlin")
class DaylightSavingApiTests extends ApiTest {

  @Test
  void workingDayStartsAt9LocalTimeBeforeAndAfterTheChange() throws Exception {
    createEventType("half-hour", 30);
    clock.moveTo("2027-03-22T08:00:00+01:00");

    var body = slots("half-hour");

    assertThat(body.path("timeZone").asString()).isEqualTo("Europe/Berlin");
    assertThat(body.path("days").size()).isEqualTo(14);
    // Friday before the change and Monday after it.
    var before = body.path("days").get(4);
    var after = body.path("days").get(7);
    assertThat(before.path("slots").size()).isEqualTo(35);
    assertThat(before.path("slots").get(0).path("startsAt").asString())
        .isEqualTo("2027-03-26T09:00:00+01:00");
    assertThat(after.path("slots").size()).isEqualTo(35);
    assertThat(after.path("slots").get(0).path("startsAt").asString())
        .isEqualTo("2027-03-29T09:00:00+02:00");
  }
}
