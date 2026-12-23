package io.hexlet.calendar.service;

public class EventTypeNotFoundException extends RuntimeException {

  public EventTypeNotFoundException(String id) {
    super("No event type with id: " + id);
  }
}
