package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import io.hexlet.calendar.service.Bookings;
import io.hexlet.calendar.service.EventTypeCatalog;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.context.TestConfiguration;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Import;
import org.springframework.context.annotation.Primary;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Base for API tests: the whole application on a random port, real HTTP, empty storage before each
 * test, and a clock that tests move. Subclasses share one Spring context unless they change the
 * settings.
 */
@Import(ApiTest.TestBeans.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class ApiTest {

  private static final HttpClient HTTP = HttpClient.newHttpClient();
  private static final JsonMapper JSON = new JsonMapper();

  @LocalServerPort private int port;

  @Autowired private EventTypeCatalog eventTypeCatalog;
  @Autowired private Bookings bookings;

  @Autowired MovableClock clock;

  @BeforeEach
  void resetDataAndTime() {
    bookings.clear();
    eventTypeCatalog.clear();
    clock.moveTo("2026-12-23T08:00:00+03:00");
  }

  HttpResponse<String> get(String path) throws IOException, InterruptedException {
    return send(request(path));
  }

  HttpResponse<String> post(String path, String body) throws IOException, InterruptedException {
    return send(
        request(path)
            .header("Content-Type", "application/json")
            .POST(HttpRequest.BodyPublishers.ofString(body)));
  }

  void createEventType(String id, int durationMinutes) throws IOException, InterruptedException {
    var body =
        "{\"id\": \"%s\", \"name\": \"Звонок\", \"durationMinutes\": %d}"
            .formatted(id, durationMinutes);
    assertThat(post("/api/event-types", body).statusCode()).isEqualTo(201);
  }

  JsonNode slots(String eventTypeId) throws IOException, InterruptedException {
    var response = get("/api/event-types/" + eventTypeId + "/slots");
    assertThat(response.statusCode()).isEqualTo(200);
    return json(response);
  }

  /** Local start times of the slots of one day, like 09:00. */
  static List<String> starts(JsonNode slotsBody, String date) {
    var result = new ArrayList<String>();
    for (var day : slotsBody.path("days")) {
      if (day.path("date").asString().equals(date)) {
        for (var slot : day.path("slots")) {
          assertThat(slot.path("startsAt").asString()).startsWith(date + "T");
          result.add(slot.path("startsAt").asString().substring(11, 16));
        }
        return result;
      }
    }
    throw new AssertionError("No day " + date + " in the answer");
  }

  HttpRequest.Builder request(String path) {
    return HttpRequest.newBuilder(URI.create("http://localhost:" + port + path));
  }

  HttpResponse<String> send(HttpRequest.Builder request) throws IOException, InterruptedException {
    return HTTP.send(request.build(), HttpResponse.BodyHandlers.ofString());
  }

  static void assertProblem(HttpResponse<String> response, int status) {
    assertThat(response.statusCode()).isEqualTo(status);
    assertThat(response.headers().firstValue("Content-Type"))
        .hasValueSatisfying(type -> assertThat(type).startsWith("application/problem+json"));
    assertThat(json(response).path("status").asInt()).isEqualTo(status);
    assertThat(json(response).path("title").asString()).isNotEmpty();
  }

  /** Field name to message; fails if a field is reported twice. */
  static Map<String, String> fieldErrors(HttpResponse<String> response) {
    assertProblem(response, 400);
    var errors = json(response).path("errors");
    assertThat(errors.isArray()).isTrue();
    var result = new TreeMap<String, String>();
    for (var error : errors) {
      assertThat(result.put(error.path("field").asString(), error.path("message").asString()))
          .isNull();
    }
    return result;
  }

  static JsonNode json(HttpResponse<String> response) {
    return json(response.body());
  }

  static JsonNode json(String text) {
    return JSON.readTree(text);
  }

  @TestConfiguration
  @Import(FailingEndpoint.class)
  static class TestBeans {

    @Bean
    @Primary
    MovableClock movableClock() {
      return new MovableClock();
    }
  }

  /** Gives the tests an endpoint that fails unexpectedly. */
  @RestController
  static class FailingEndpoint {

    @GetMapping("/api/test-failure")
    String fail() {
      throw new IllegalStateException("secret");
    }
  }
}
