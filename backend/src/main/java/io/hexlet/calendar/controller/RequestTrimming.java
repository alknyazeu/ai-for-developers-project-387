package io.hexlet.calendar.controller;

import io.hexlet.calendar.api.model.CreateBooking;
import io.hexlet.calendar.api.model.EventType;
import java.lang.reflect.Type;
import org.jspecify.annotations.Nullable;
import org.springframework.core.MethodParameter;
import org.springframework.http.HttpInputMessage;
import org.springframework.http.converter.HttpMessageConverter;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.servlet.mvc.method.annotation.RequestBodyAdviceAdapter;

/**
 * Trims free text in request bodies. Happens before validation, so length limits apply to the
 * trimmed text. Ids are left alone: a space in an id is a format error.
 */
@RestControllerAdvice
class RequestTrimming extends RequestBodyAdviceAdapter {

  @Override
  public boolean supports(
      MethodParameter parameter,
      Type targetType,
      Class<? extends HttpMessageConverter<?>> converterType) {
    return targetType == EventType.class || targetType == CreateBooking.class;
  }

  @Override
  public Object afterBodyRead(
      Object body,
      HttpInputMessage inputMessage,
      MethodParameter parameter,
      Type targetType,
      Class<? extends HttpMessageConverter<?>> converterType) {
    if (body instanceof EventType eventType) {
      eventType.setName(trim(eventType.getName()));
      var description = trim(eventType.getDescription());
      eventType.setDescription(description == null || description.isEmpty() ? null : description);
    }
    if (body instanceof CreateBooking booking) {
      booking.setGuestName(trim(booking.getGuestName()));
      booking.setGuestEmail(trim(booking.getGuestEmail()));
      var topic = trim(booking.getGuestTopic());
      booking.setGuestTopic(topic == null || topic.isEmpty() ? null : topic);
    }
    return body;
  }

  /**
   * Trims the same characters as {@code trim()} in JavaScript, so the form and the server agree.
   */
  private static @Nullable String trim(@Nullable String text) {
    if (text == null) {
      return null;
    }
    int start = 0;
    int end = text.length();
    while (start < end && isSpace(text.charAt(start))) {
      start++;
    }
    while (end > start && isSpace(text.charAt(end - 1))) {
      end--;
    }
    return text.substring(start, end);
  }

  private static boolean isSpace(char character) {
    return Character.isWhitespace(character)
        || Character.isSpaceChar(character)
        || character == '\uFEFF';
  }
}
