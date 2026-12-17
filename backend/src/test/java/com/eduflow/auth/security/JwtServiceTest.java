package com.eduflow.auth.security;

import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import org.junit.jupiter.api.Test;

import java.lang.reflect.Field;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

class JwtServiceTest {

    private final JwtService jwtService = new JwtService(new JwtProperties(
            "test-secret-key-at-least-64-bytes-long-for-eduflow-jwt-signing-tests-123456",
            900_000L,
            604_800_000L
    ));

    @Test
    void generatesAndParsesAccessTokenWithTenantAndRoleClaims() throws Exception {
        UUID userId = UUID.randomUUID();
        UUID estId = UUID.randomUUID();

        User user = new User();
        setId(user, userId);
        user.setEstablishmentId(estId);
        user.setEmail("instructor@eduflow.dev");
        user.setFullName("Dr. Sarah Jenkins");
        user.setRole(Role.INSTRUCTOR);

        String token = jwtService.generateAccessToken(user);
        var parsed = jwtService.parseAccessToken(token);

        assertThat(parsed).isPresent();
        assertThat(parsed.get().userId()).isEqualTo(userId);
        assertThat(parsed.get().establishmentId()).isEqualTo(estId);
        assertThat(parsed.get().email()).isEqualTo("instructor@eduflow.dev");
        assertThat(parsed.get().role()).isEqualTo(Role.INSTRUCTOR);
    }

    @Test
    void rejectsTamperedToken() {
        assertThat(jwtService.parseAccessToken("eyJhbGciOiJIUzI1NiJ9.tampered.signature")).isEmpty();
    }

    @Test
    void hashesRefreshTokensDeterministically() {
        String raw = jwtService.generateOpaqueRefreshToken();
        assertThat(raw).hasSizeGreaterThan(32);
        assertThat(jwtService.hashRefreshToken(raw)).isEqualTo(jwtService.hashRefreshToken(raw));
        assertThat(jwtService.hashRefreshToken(raw)).isNotEqualTo(raw);
    }

    private void setId(User user, UUID id) throws Exception {
        Field idField = user.getClass().getSuperclass().getSuperclass().getDeclaredField("id");
        idField.setAccessible(true);
        idField.set(user, id);
    }
}
