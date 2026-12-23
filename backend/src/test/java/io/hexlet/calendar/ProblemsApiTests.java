package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpRequest;
import org.junit.jupiter.api.Test;

/** Errors outside the contract come in the same format, but without a code. */
class ProblemsApiTests extends ApiTest {

  @Test
  void unknownApiPathIsNotFound() throws Exception {
    var response = get("/api/nope");

    assertProblem(response, 404);
    assertThat(json(response).path("detail").asString()).isEqualTo("Такого адреса нет");
    assertThat(json(response).has("code")).isFalse();
  }

  @Test
  void unsupportedMethodIsNotAllowed() throws Exception {
    var response =
        send(request("/api/event-types").method("DELETE", HttpRequest.BodyPublishers.noBody()));

    assertProblem(response, 405);
    assertThat(json(response).path("detail").asString()).isEqualTo("Метод не поддерживается");
    assertThat(json(response).has("code")).isFalse();
  }

  @Test
  void unexpectedFailureDoesNotLeakDetails() throws Exception {
    var response = get("/api/test-failure");

    assertProblem(response, 500);
    assertThat(json(response).path("detail").asString()).isEqualTo("Внутренняя ошибка сервера");
    assertThat(json(response).has("code")).isFalse();
    assertThat(response.body()).doesNotContain("secret");
  }
}
