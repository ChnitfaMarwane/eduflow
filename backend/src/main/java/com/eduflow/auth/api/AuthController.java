package com.eduflow.auth.api;

import com.eduflow.auth.api.AuthDtos.AuthTokenResponse;
import com.eduflow.auth.api.AuthDtos.LoginRequest;
import com.eduflow.auth.api.AuthDtos.RefreshRequest;
import com.eduflow.auth.api.AuthDtos.RegisterRequest;
import com.eduflow.auth.api.AuthDtos.UpdatePreferencesRequest;
import com.eduflow.auth.api.AuthDtos.UserProfileResponse;
import com.eduflow.auth.security.SecurityUtils;
import com.eduflow.auth.service.AuthService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/auth")
@Tag(name = "Authentication", description = "Stateless JWT authentication, refresh token rotation, and user profile")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/register")
    @Operation(summary = "Register a new learner account within an establishment")
    public ResponseEntity<AuthTokenResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping("/login")
    @Operation(summary = "Authenticate with email and password to receive JWT access + refresh tokens")
    public ResponseEntity<AuthTokenResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }

    @PostMapping("/refresh")
    @Operation(summary = "Rotate a valid refresh token for a new JWT access + refresh token pair")
    public ResponseEntity<AuthTokenResponse> refresh(@Valid @RequestBody RefreshRequest request) {
        return ResponseEntity.ok(authService.refresh(request));
    }

    @PostMapping("/logout")
    @Operation(summary = "Revoke a refresh token")
    public ResponseEntity<Void> logout(@Valid @RequestBody RefreshRequest request) {
        authService.logout(request);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/me")
    @Operation(summary = "Get the currently authenticated user's profile and establishment context")
    public ResponseEntity<UserProfileResponse> me() {
        return ResponseEntity.ok(authService.getProfile(SecurityUtils.currentUser()));
    }

    @PatchMapping("/me/preferences")
    @Operation(summary = "Persist user UI language preference (en / fr)")
    public ResponseEntity<UserProfileResponse> updatePreferences(@Valid @RequestBody UpdatePreferencesRequest request) {
        return ResponseEntity.ok(authService.updatePreferences(SecurityUtils.currentUser(), request));
    }
}
