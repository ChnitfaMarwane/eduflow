package com.eduflow.auth.service;

import com.eduflow.auth.api.AuthDtos.AuthTokenResponse;
import com.eduflow.auth.api.AuthDtos.LoginRequest;
import com.eduflow.auth.api.AuthDtos.RefreshRequest;
import com.eduflow.auth.api.AuthDtos.RegisterRequest;
import com.eduflow.auth.api.AuthDtos.UpdatePreferencesRequest;
import com.eduflow.auth.api.AuthDtos.UserProfileResponse;
import com.eduflow.auth.domain.Establishment;
import com.eduflow.auth.domain.RefreshToken;
import com.eduflow.auth.domain.Role;
import com.eduflow.auth.domain.User;
import com.eduflow.auth.repository.EstablishmentRepository;
import com.eduflow.auth.repository.RefreshTokenRepository;
import com.eduflow.auth.repository.UserRepository;
import com.eduflow.auth.security.AuthenticatedUser;
import com.eduflow.auth.security.JwtService;
import com.eduflow.common.error.ApiException;
import com.eduflow.common.error.ResourceNotFoundException;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.Locale;

@Service
public class AuthService {

    private static final String DEFAULT_ESTABLISHMENT_CODE = "EDUFLOW-MAIN";

    private final UserRepository userRepository;
    private final EstablishmentRepository establishmentRepository;
    private final RefreshTokenRepository refreshTokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthService(
            UserRepository userRepository,
            EstablishmentRepository establishmentRepository,
            RefreshTokenRepository refreshTokenRepository,
            PasswordEncoder passwordEncoder,
            JwtService jwtService
    ) {
        this.userRepository = userRepository;
        this.establishmentRepository = establishmentRepository;
        this.refreshTokenRepository = refreshTokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.jwtService = jwtService;
    }

    @Transactional
    public AuthTokenResponse register(RegisterRequest request) {
        Establishment establishment = resolveEstablishment(request.establishmentCode());
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);

        if (userRepository.existsByEstablishmentIdAndEmailIgnoreCase(establishment.getId(), normalizedEmail)) {
            throw new ApiException(HttpStatus.CONFLICT, "EMAIL_ALREADY_EXISTS", "An account with this email already exists in this establishment.");
        }

        User user = new User();
        user.setEstablishmentId(establishment.getId());
        user.setEmail(normalizedEmail);
        user.setPasswordHash(passwordEncoder.encode(request.password()));
        user.setFullName(request.fullName().trim());
        user.setRole(Role.LEARNER);
        user.setPreferredLanguage(request.preferredLanguage() != null ? request.preferredLanguage() : "en");
        user.setActive(true);
        user = userRepository.save(user);

        return issueTokens(user, establishment);
    }

    @Transactional
    public AuthTokenResponse login(LoginRequest request) {
        String normalizedEmail = request.email().trim().toLowerCase(Locale.ROOT);
        User user;
        Establishment establishment;

        if (request.establishmentCode() != null && !request.establishmentCode().isBlank()) {
            establishment = resolveEstablishment(request.establishmentCode());
            user = userRepository.findByEstablishmentIdAndEmailIgnoreCase(establishment.getId(), normalizedEmail)
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password."));
        } else {
            user = userRepository.findByEmailIgnoreCase(normalizedEmail)
                    .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password."));
            establishment = establishmentRepository.findById(user.getEstablishmentId())
                    .orElseThrow(() -> new ResourceNotFoundException("Establishment", user.getEstablishmentId()));
        }

        if (!user.isActive() || !passwordEncoder.matches(request.password(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_CREDENTIALS", "Invalid email or password.");
        }

        return issueTokens(user, establishment);
    }

    @Transactional
    public AuthTokenResponse refresh(RefreshRequest request) {
        String tokenHash = jwtService.hashRefreshToken(request.refreshToken());
        RefreshToken stored = refreshTokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is invalid or expired."));

        Instant now = Instant.now();
        if (!stored.isValid(now)) {
            throw new ApiException(HttpStatus.UNAUTHORIZED, "INVALID_REFRESH_TOKEN", "Refresh token is revoked or expired.");
        }

        // Rotate refresh token on every use
        stored.setRevokedAt(now);
        refreshTokenRepository.save(stored);

        User user = userRepository.findById(stored.getUserId())
                .filter(User::isActive)
                .orElseThrow(() -> new ApiException(HttpStatus.UNAUTHORIZED, "USER_INACTIVE", "User account is inactive."));
        Establishment establishment = establishmentRepository.findById(user.getEstablishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Establishment", user.getEstablishmentId()));

        return issueTokens(user, establishment);
    }

    @Transactional
    public void logout(RefreshRequest request) {
        String tokenHash = jwtService.hashRefreshToken(request.refreshToken());
        refreshTokenRepository.findByTokenHash(tokenHash).ifPresent(token -> {
            if (token.getRevokedAt() == null) {
                token.setRevokedAt(Instant.now());
                refreshTokenRepository.save(token);
            }
        });
    }

    @Transactional(readOnly = true)
    public UserProfileResponse getProfile(AuthenticatedUser principal) {
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ResourceNotFoundException("User", principal.userId()));
        Establishment establishment = establishmentRepository.findById(user.getEstablishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Establishment", user.getEstablishmentId()));
        return toProfile(user, establishment);
    }

    @Transactional
    public UserProfileResponse updatePreferences(AuthenticatedUser principal, UpdatePreferencesRequest request) {
        User user = userRepository.findById(principal.userId())
                .orElseThrow(() -> new ResourceNotFoundException("User", principal.userId()));
        user.setPreferredLanguage(request.preferredLanguage());
        User updated = userRepository.save(user);
        Establishment establishment = establishmentRepository.findById(updated.getEstablishmentId())
                .orElseThrow(() -> new ResourceNotFoundException("Establishment", updated.getEstablishmentId()));
        return toProfile(updated, establishment);
    }

    private AuthTokenResponse issueTokens(User user, Establishment establishment) {
        String accessToken = jwtService.generateAccessToken(user);
        String rawRefreshToken = jwtService.generateOpaqueRefreshToken();

        RefreshToken refreshEntity = new RefreshToken();
        refreshEntity.setUserId(user.getId());
        refreshEntity.setTokenHash(jwtService.hashRefreshToken(rawRefreshToken));
        refreshEntity.setExpiresAt(jwtService.computeRefreshExpiry());
        refreshTokenRepository.save(refreshEntity);

        return new AuthTokenResponse(
                accessToken,
                rawRefreshToken,
                "Bearer",
                jwtService.getAccessExpirationSeconds(),
                toProfile(user, establishment)
        );
    }

    private Establishment resolveEstablishment(String code) {
        String resolvedCode = (code == null || code.isBlank()) ? DEFAULT_ESTABLISHMENT_CODE : code.trim().toUpperCase(Locale.ROOT);
        return establishmentRepository.findByCode(resolvedCode)
                .filter(Establishment::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Establishment", resolvedCode));
    }

    private UserProfileResponse toProfile(User user, Establishment establishment) {
        return new UserProfileResponse(
                user.getId(),
                establishment.getId(),
                establishment.getCode(),
                establishment.getName(),
                user.getEmail(),
                user.getFullName(),
                user.getRole(),
                user.getPreferredLanguage(),
                user.getCreatedAt()
        );
    }
}
