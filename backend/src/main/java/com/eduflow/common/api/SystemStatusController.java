package com.eduflow.common.api;

import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.Arrays;
import java.util.List;

@RestController
@RequestMapping("/api/v1/system")
@Tag(name = "System", description = "Platform readiness, version metadata, and authoritative server UTC clock")
public class SystemStatusController {

    private final Environment environment;
    private final String appName;
    private final String appVersion;

    public SystemStatusController(
            Environment environment,
            @Value("${info.app.name:EduFlow Platform API}") String appName,
            @Value("${info.app.version:0.1.0-SNAPSHOT}") String appVersion
    ) {
        this.environment = environment;
        this.appName = appName;
        this.appVersion = appVersion;
    }

    @GetMapping("/ping")
    @Operation(
            summary = "Ping EduFlow API",
            description = "Returns service readiness metadata, API version, active Spring profiles, and authoritative server UTC timestamp."
    )
    public ResponseEntity<SystemStatusResponse> ping() {
        List<String> profiles = Arrays.asList(environment.getActiveProfiles());
        return ResponseEntity.ok(new SystemStatusResponse(
                "UP",
                appName,
                appVersion,
                "v1",
                Instant.now(),
                profiles
        ));
    }

    public record SystemStatusResponse(
            String status,
            String service,
            String version,
            String apiVersion,
            Instant serverTimeUtc,
            List<String> activeProfiles
    ) {
    }
}
