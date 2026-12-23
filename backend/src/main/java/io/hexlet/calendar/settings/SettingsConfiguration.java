package io.hexlet.calendar.settings;

import java.time.Clock;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
@EnableConfigurationProperties(OwnerSettings.class)
class SettingsConfiguration {

  /** The only source of the current time in the application; tests replace it. */
  @Bean
  Clock clock() {
    return Clock.systemUTC();
  }
}
