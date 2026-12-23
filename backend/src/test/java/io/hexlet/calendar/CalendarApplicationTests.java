package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import org.junit.jupiter.api.Test;

/** Smoke test: the application starts and answers HTTP requests. */
class CalendarApplicationTests extends ApiTest {

  @Test
  void pingRespondsOk() throws Exception {
    var response = get("/api/ping");

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(response.body()).contains("\"status\":\"ok\"");
  }

  @Test
  void healthIsUp() throws Exception {
    var response = get("/actuator/health");

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(response.body()).contains("UP");
  }
}
