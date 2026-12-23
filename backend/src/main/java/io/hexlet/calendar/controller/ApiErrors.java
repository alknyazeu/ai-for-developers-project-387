package io.hexlet.calendar.controller;

import io.hexlet.calendar.api.model.EventTypeIdTakenProblem;
import io.hexlet.calendar.api.model.EventTypeNotFoundProblem;
import io.hexlet.calendar.api.model.FieldError;
import io.hexlet.calendar.api.model.SlotUnavailableProblem;
import io.hexlet.calendar.api.model.ValidationProblem;
import io.hexlet.calendar.service.EventTypeIdTakenException;
import io.hexlet.calendar.service.EventTypeNotFoundException;
import io.hexlet.calendar.service.NotASlotException;
import io.hexlet.calendar.service.SlotUnavailableException;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import org.jspecify.annotations.Nullable;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.context.MessageSource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.MediaType;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;
import tools.jackson.core.JacksonException;
import tools.jackson.core.exc.InputCoercionException;
import tools.jackson.databind.DatabindException;

/**
 * Turns every error into {@code application/problem+json}. Errors from the contract carry a {@code
 * code}; the rest (404, 405, 500 and so on) are plain problem details without one.
 */
@RestControllerAdvice
class ApiErrors extends ResponseEntityExceptionHandler {

  private static final Logger LOG = LoggerFactory.getLogger(ApiErrors.class);

  private final MessageSource messages;

  ApiErrors(MessageSource messages) {
    this.messages = messages;
  }

  @ExceptionHandler
  ResponseEntity<Object> handleIdTaken(EventTypeIdTakenException exception) {
    var status = HttpStatus.CONFLICT;
    return problem(
        status,
        new EventTypeIdTakenProblem(
            status.getReasonPhrase(),
            status.value(),
            "Тип встречи с таким id уже есть",
            EventTypeIdTakenProblem.CodeEnum.EVENT_TYPE_ID_TAKEN));
  }

  @ExceptionHandler
  ResponseEntity<Object> handleNotFound(EventTypeNotFoundException exception) {
    var status = HttpStatus.NOT_FOUND;
    return problem(
        status,
        new EventTypeNotFoundProblem(
            status.getReasonPhrase(),
            status.value(),
            "Такого типа встречи нет",
            EventTypeNotFoundProblem.CodeEnum.EVENT_TYPE_NOT_FOUND));
  }

  @ExceptionHandler
  ResponseEntity<Object> handleSlotUnavailable(SlotUnavailableException exception) {
    return switch (exception.reason()) {
      case TAKEN ->
          slotUnavailable(
              SlotUnavailableProblem.CodeEnum.SLOT_TAKEN,
              "Это время только что заняли. Выберите другое");
      case STARTED ->
          slotUnavailable(
              SlotUnavailableProblem.CodeEnum.SLOT_STARTED,
              "Это время уже прошло, выберите другое");
    };
  }

  private static ResponseEntity<Object> slotUnavailable(
      SlotUnavailableProblem.CodeEnum code, String detail) {
    var status = HttpStatus.CONFLICT;
    return problem(
        status, new SlotUnavailableProblem(status.getReasonPhrase(), status.value(), detail, code));
  }

  @ExceptionHandler
  ResponseEntity<Object> handleNotASlot(NotASlotException exception, Locale locale) {
    var message = messages.getMessage("NotASlot.createBooking.startsAt", null, locale);
    return validationProblem(List.of(new FieldError("startsAt", message)));
  }

  @ExceptionHandler
  ResponseEntity<Object> handleUnexpected(Exception exception) {
    LOG.error("Unexpected error", exception);
    var status = HttpStatus.INTERNAL_SERVER_ERROR;
    return problem(status, ProblemDetail.forStatusAndDetail(status, "Внутренняя ошибка сервера"));
  }

  /** Replaces the English details of Spring. */
  @Override
  protected ResponseEntity<Object> createResponseEntity(
      @Nullable Object body, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
    if (body instanceof ProblemDetail problem) {
      problem.setDetail(
          switch (status.value()) {
            case 404 -> "Такого адреса нет";
            case 405 -> "Метод не поддерживается";
            default -> "Не удалось обработать запрос";
          });
    }
    return super.createResponseEntity(body, headers, status, request);
  }

  @Override
  protected ResponseEntity<Object> handleMethodArgumentNotValid(
      MethodArgumentNotValidException exception,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    // Several constraints may fail on one field; its message is the same for all of them.
    Map<String, FieldError> errors = new LinkedHashMap<>();
    for (var error : exception.getBindingResult().getFieldErrors()) {
      errors.putIfAbsent(
          error.getField(),
          new FieldError(error.getField(), messages.getMessage(error, request.getLocale())));
    }
    return validationProblem(List.copyOf(errors.values()));
  }

  @Override
  protected ResponseEntity<Object> handleHttpMessageNotReadable(
      HttpMessageNotReadableException exception,
      HttpHeaders headers,
      HttpStatusCode status,
      WebRequest request) {
    // The JSON itself is fine, but a value does not fit its field, such as 30.5 minutes.
    if (exception.getCause() instanceof JacksonException cause
        && (cause instanceof DatabindException || cause instanceof InputCoercionException)
        && !cause.getPath().isEmpty()) {
      var field = cause.getPath().getFirst().getPropertyName();
      if (field != null) {
        var message =
            messages.getMessage(
                "typeMismatch." + field, null, "Неверное значение", request.getLocale());
        return validationProblem(List.of(new FieldError(field, message)));
      }
    }
    return validationProblem(List.of());
  }

  private static ResponseEntity<Object> validationProblem(List<FieldError> errors) {
    var status = HttpStatus.BAD_REQUEST;
    return problem(
        status,
        new ValidationProblem(
            status.getReasonPhrase(),
            status.value(),
            "Проверьте введённые данные",
            ValidationProblem.CodeEnum.VALIDATION_FAILED,
            errors));
  }

  private static ResponseEntity<Object> problem(HttpStatus status, @Nullable Object body) {
    return ResponseEntity.status(status).contentType(MediaType.APPLICATION_PROBLEM_JSON).body(body);
  }
}
