package io.hexlet.calendar.controller;

import io.hexlet.calendar.api.SystemApi;
import io.hexlet.calendar.api.model.Pong;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RestController;

@RestController
public class SystemController implements SystemApi {

  @Override
  public ResponseEntity<Pong> systemPing() {
    return ResponseEntity.ok(new Pong(Pong.StatusEnum.OK));
  }
}
