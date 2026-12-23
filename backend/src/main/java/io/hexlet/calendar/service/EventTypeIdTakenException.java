package io.hexlet.calendar.service;

public class EventTypeIdTakenException extends RuntimeException {

  public EventTypeIdTakenException(String id) {
    super("Event type id is taken: " + id);
  }
}
