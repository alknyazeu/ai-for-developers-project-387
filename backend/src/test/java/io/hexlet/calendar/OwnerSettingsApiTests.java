package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.test.context.TestPropertySource;

/** Every setting of the owner is replaced by an environment variable. */
@TestPropertySource(
    properties = {
      "OWNER_TIME_ZONE=Asia/Kolkata",
      "WORKING_DAYS=saturday, SUNDAY",
      "WORKING_HOURS_START=10:20",
      "WORKING_HOURS_END=11:25"
    })
class OwnerSettingsApiTests extends ApiTest {

  @Test
  void slotsFollowTheSettings() throws Exception {
    createEventType("half-hour", 30);
    clock.moveTo("2026-12-23T08:00:00+05:30");

    var body = slots("half-hour");

    assertThat(body.path("timeZone").asString()).isEqualTo("Asia/Kolkata");
    assertThat(starts(body, "2026-12-25")).isEmpty();
    assertThat(starts(body, "2026-12-26")).containsExactly("10:20", "10:35", "10:50");
    assertThat(starts(body, "2026-12-27")).containsExactly("10:20", "10:35", "10:50");
    assertThat(starts(body, "2026-12-28")).isEmpty();
  }

  @Test
  void durationLimitIsTheLengthOfWorkingHours() throws Exception {
    var response =
        post(
            "/api/event-types",
            """
            {"id": "long", "name": "Долгий звонок", "durationMinutes": 75}\
            """);

    assertThat(fieldErrors(response)).isEqualTo(Map.of("durationMinutes", "Не больше 65 минут"));
  }
}
