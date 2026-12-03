package com.leadpilot;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class LeadPilotApplication {
    public static void main(String[] args) {
        SpringApplication.run(LeadPilotApplication.class, args);
    }
}
