package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.ValueSource;

/**
 * Which addresses open the frontend (ADR-0004). The real one is only in the jar; here a tiny
 * replacement from the test resources is served.
 */
class FrontendServingTests extends ApiTest {

  private static final String BROWSER = "text/html,application/xhtml+xml,*/*;q=0.8";

  @ParameterizedTest
  @ValueSource(
      strings = {
        "/",
        "/booking",
        "/booking/",
        "/booking/doctor-visit",
        "/booking/doctor-visit?from=mail",
        "/owner",
        "/no/such/page",
        "/apiary",
        "/booking/a%2Fb",
        "/v1.2/page"
      })
  void pagesOpenTheFrontend(String path) throws Exception {
    var response = open(path);

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(response.headers().firstValue("Content-Type"))
        .hasValueSatisfying(type -> assertThat(type).startsWith("text/html"));
    assertThat(response.body()).contains("Test frontend");
    // The names of the files it refers to change with every build.
    assertThat(response.headers().firstValue("Cache-Control")).hasValue("no-cache");
  }

  @Test
  void filesAreServedAsTheyAre() throws Exception {
    var response = open("/assets/app.js");

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(response.headers().firstValue("Content-Type"))
        .hasValueSatisfying(type -> assertThat(type).startsWith("text/javascript"));
    assertThat(response.body()).contains("console.log");
    assertThat(response.headers().firstValue("Cache-Control"))
        .hasValueSatisfying(value -> assertThat(value).contains("immutable"));
  }

  @ParameterizedTest
  @ValueSource(
      strings = {
        "/api",
        "/api/",
        "/api/nope",
        "/api/nope/deeper",
        "/api/a%2Fb",
        "/api%2Fnope",
        "/actuator%2Fenv",
        "/assets/a%2Fb",
        "/assets/..%2Findex.html",
        "/assets/..%2F..%2Fapplication.properties",
        "/%61pi/nope",
        "/./api/nope",
        "//api/nope",
        "/;x/api/nope",
        "/actuator/nope",
        "/./actuator/nope",
        "/actuator/env",
        "/assets",
        "/assets/nope",
        "//assets/nope",
        "/./assets/nope",
        "/assets/nope.js",
        "/nope.png",
        "/booking/nope.html",
        "/booking/nope.html/"
      })
  void unknownApiAddressesAndFilesAreNotFound(String path) throws Exception {
    assertProblem(open(path), 404);
  }

  @ParameterizedTest
  @ValueSource(strings = {"/", "/booking"})
  void pagesDoNotDependOnTheAcceptHeader(String path) throws Exception {
    var response = send(request(path).header("Accept", "application/json"));

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(response.body()).contains("Test frontend");
  }

  @Test
  void unknownApiAddressIsNotFoundForEveryMethod() throws Exception {
    assertProblem(post("/api/nope", "{}"), 404);
    assertProblem(send(request("/api/nope").DELETE()), 404);
  }

  private HttpResponse<String> open(String path) throws Exception {
    return send(request(path).header("Accept", BROWSER));
  }
}
