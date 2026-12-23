package io.hexlet.calendar;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;
import java.util.concurrent.Callable;
import java.util.concurrent.CyclicBarrier;
import java.util.concurrent.Executors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;
import org.junit.jupiter.params.provider.ValueSource;
import tools.jackson.databind.json.JsonMapper;

/** Creating event types and reading the catalog over HTTP. */
class EventTypesApiTests extends ApiTest {

  private static final String PATH = "/api/event-types";

  @Test
  void catalogIsEmptyAfterStart() throws Exception {
    var response = get(PATH);

    assertThat(response.statusCode()).isEqualTo(200);
    assertThat(json(response)).isEqualTo(json("[]"));
  }

  @Test
  void createdEventTypesAreListedInCreationOrder() throws Exception {
    var doctor =
        """
        {"id": "doctor-visit", "name": "Запись к врачу",
         "description": "Онлайн-консультация\\nпо видео", "durationMinutes": 30}\
        """;
    var call =
        """
        {"id": "a-call", "name": "Звонок", "durationMinutes": 45}\
        """;

    var created = post(PATH, doctor);
    post(PATH, call);

    assertThat(created.statusCode()).isEqualTo(201);
    assertThat(json(created)).isEqualTo(json(doctor));
    // The second one has no "description" key at all, not a null.
    assertThat(json(get(PATH))).isEqualTo(json("[" + doctor + "," + call + "]"));
  }

  @Test
  void repeatedIdIsRejectedAndKeepsTheExistingEventType() throws Exception {
    var original = eventType(Map.of("name", "Первый"));
    post(PATH, original);

    var response = post(PATH, eventType(Map.of("name", "Второй")));

    assertProblem(response, 409);
    assertThat(json(response).path("code").asString()).isEqualTo("event-type-id-taken");
    assertThat(json(response).path("detail").asString())
        .isEqualTo("Тип встречи с таким id уже есть");
    assertThat(json(get(PATH))).isEqualTo(json("[" + original + "]"));

    // Unlike a booking, an exact repeat is rejected too.
    assertThat(post(PATH, original).statusCode()).isEqualTo(409);
  }

  @Test
  void simultaneousRequestsWithOneIdCreateExactlyOneEventType() throws Exception {
    int requests = 8;
    try (var executor = Executors.newFixedThreadPool(requests)) {
      for (int round = 0; round < 100; round++) {
        var id = "round-" + round;
        var barrier = new CyclicBarrier(requests);
        List<Callable<Integer>> calls = new ArrayList<>();
        for (int i = 0; i < requests; i++) {
          var body = eventType(Map.of("id", id, "name", "Запрос " + i));
          calls.add(() -> {
            barrier.await();
            return post(PATH, body).statusCode();
          });
        }
        var statuses = new ArrayList<Integer>();
        for (var result : executor.invokeAll(calls)) {
          statuses.add(result.get());
        }
        assertThat(statuses).containsOnlyOnce(201);
        assertThat(statuses).filteredOn(status -> status != 201).hasSize(7).containsOnly(409);
      }
    }
    assertThat(json(get(PATH)).size()).isEqualTo(100);
  }

  @Test
  void spacesAroundTextAreTrimmedBeforeValidation() throws Exception {
    var response =
        post(
            PATH,
            eventType(
                Map.of("name", "  " + "я".repeat(100) + " ", "description", "\n Текст\nещё \n")));

    assertThat(response.statusCode()).isEqualTo(201);
    assertThat(json(response).path("name").asString()).isEqualTo("я".repeat(100));
    assertThat(json(response).path("description").asString()).isEqualTo("Текст\nещё");
  }

  @Test
  void blankDescriptionIsTheSameAsNone() throws Exception {
    var response = post(PATH, eventType(Map.of("description", "  \n ")));

    assertThat(response.statusCode()).isEqualTo(201);
    assertThat(json(response).has("description")).isFalse();
  }

  @Test
  void allInvalidFieldsAreReportedAtOnce() throws Exception {
    var response =
        post(
            PATH,
            eventType(
                Map.of(
                    "id",
                    "Doctor Visit",
                    "name",
                    "   ",
                    "description",
                    "я".repeat(501),
                    "durationMinutes",
                    20)));

    assertThat(json(response).path("code").asString()).isEqualTo("validation-failed");
    assertThat(json(response).path("detail").asString()).isEqualTo("Проверьте введённые данные");
    assertThat(fieldErrors(response))
        .isEqualTo(
            Map.of(
                "id",
                "Строчные латинские буквы, цифры и дефисы между ними, не больше 50 символов",
                "name",
                "Введите название: одна строка, не больше 100 символов",
                "description",
                "Не больше 500 символов",
                "durationMinutes",
                "Длительность должна быть кратна 15 минутам"));
    assertThat(json(get(PATH)).size()).isZero();
  }

  @Test
  void requiredFieldsAreReportedWhenMissing() throws Exception {
    assertThat(fieldErrors(post(PATH, "{}"))).containsOnlyKeys("id", "name", "durationMinutes");
  }

  @ParameterizedTest
  @ValueSource(
      strings = {"", " doctor", "doctor ", "Doctor", "врач", "a.b", "a--b", "-a", "a-", "a_b"})
  void malformedIdIsRejected(String id) throws Exception {
    assertThat(fieldErrors(post(PATH, eventType(Map.of("id", id))))).containsOnlyKeys("id");
  }

  @Test
  void idLengthIsLimited() throws Exception {
    assertThat(post(PATH, eventType(Map.of("id", "a".repeat(50)))).statusCode()).isEqualTo(201);
    assertThat(fieldErrors(post(PATH, eventType(Map.of("id", "a".repeat(51))))))
        .containsOnlyKeys("id");
  }

  @Test
  void nameIsOneLineOfAtMost100Characters() throws Exception {
    assertThat(fieldErrors(post(PATH, eventType(Map.of("name", "я".repeat(101))))))
        .containsOnlyKeys("name");
    assertThat(fieldErrors(post(PATH, eventType(Map.of("name", "Две\nстроки")))))
        .containsOnlyKeys("name");
  }

  @Test
  void descriptionMayHave500Characters() throws Exception {
    assertThat(post(PATH, eventType(Map.of("description", "я".repeat(500)))).statusCode())
        .isEqualTo(201);
  }

  @ParameterizedTest
  @ValueSource(ints = {-15, 0, 7})
  void durationIsAtLeast15Minutes(int minutes) throws Exception {
    assertThat(fieldErrors(post(PATH, eventType(Map.of("durationMinutes", minutes)))))
        .isEqualTo(Map.of("durationMinutes", "Не меньше 15 минут"));
  }

  @Test
  void shortestDurationIs15Minutes() throws Exception {
    assertThat(post(PATH, eventType(Map.of("durationMinutes", 15))).statusCode()).isEqualTo(201);
  }

  @ParameterizedTest
  @ValueSource(strings = {"", "{", "null", "[]", "{\"id\": \"a\", \"durationMinutes\": }"})
  void unreadableBodyHasNoFieldErrors(String body) throws Exception {
    var response = post(PATH, body);

    assertThat(fieldErrors(response)).isEmpty();
    assertThat(json(response).path("code").asString()).isEqualTo("validation-failed");
    assertThat(json(get(PATH)).size()).isZero();
  }

  @Test
  void durationIsAtMostTheWorkingDay() throws Exception {
    assertThat(post(PATH, eventType(Map.of("durationMinutes", 540))).statusCode()).isEqualTo(201);

    var tooLong = post(PATH, eventType(Map.of("id", "Bad", "durationMinutes", 555)));

    assertThat(fieldErrors(tooLong))
        .containsOnlyKeys("id", "durationMinutes")
        .containsEntry("durationMinutes", "Не больше 540 минут");
  }

  @ParameterizedTest
  @ValueSource(strings = {"\"час\"", "\"30\"", "\"\"", "true", "30.5", "3000000000"})
  void durationThatIsNotAWholeNumberIsReportedAtTheField(String minutes) throws Exception {
    var body = "{\"id\": \"a\", \"name\": \"b\", \"durationMinutes\": " + minutes + "}";

    assertThat(fieldErrors(post(PATH, body)))
        .isEqualTo(Map.of("durationMinutes", "Укажите длительность целым числом минут"));
    assertThat(json(get(PATH)).size()).isZero();
  }

  @ParameterizedTest
  @CsvSource({
    "id, 'Строчные латинские буквы, цифры и дефисы между ними, не больше 50 символов'",
    "name, 'Введите название: одна строка, не больше 100 символов'",
    "description, Описание должно быть текстом"
  })
  void textThatIsNotAStringIsReportedAtTheField(String field, String message) throws Exception {
    for (Object value : List.of(5, 1.5, true, List.of("a"), Map.of("a", "b"))) {
      assertThat(fieldErrors(post(PATH, eventType(Map.of(field, value)))))
          .as("%s = %s", field, value)
          .isEqualTo(Map.of(field, message));
    }
    assertThat(json(get(PATH)).size()).isZero();
  }

  @Test
  void nonBreakingSpacesAreTrimmedLikeInTheForm() throws Exception {
    var nbsp = "\u00a0";

    var response =
        post(PATH, eventType(Map.of("name", "я".repeat(100) + nbsp, "description", nbsp)));

    assertThat(response.statusCode()).isEqualTo(201);
    assertThat(json(response).path("name").asString()).isEqualTo("я".repeat(100));
    assertThat(json(response).has("description")).isFalse();
    assertThat(fieldErrors(post(PATH, eventType(Map.of("id", "b", "name", nbsp)))))
        .containsOnlyKeys("name");
  }

  /** A valid request body with some fields replaced. */
  private static String eventType(Map<String, Object> changes) {
    Map<String, Object> fields =
        new TreeMap<>(
            Map.of("id", "doctor-visit", "name", "Запись к врачу", "durationMinutes", 30));
    fields.putAll(changes);
    return new JsonMapper().writeValueAsString(fields);
  }
}
