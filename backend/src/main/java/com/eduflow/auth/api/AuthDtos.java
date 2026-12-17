package com.eduflow.auth.api;

import com.eduflow.auth.domain.Role;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

public final class AuthDtos {

    private AuthDtos() {
    }

    public record RegisterRequest(
            @NotBlank @Email String email,
            @NotBlank @Size(min = 8, max = 128) String password,
            @NotBlank @Size(min = 2, max = 120) String fullName,
            String establishmentCode,
            @Pattern(regexp = "^(en|fr)$", message = "Language must be 'en' or 'fr'")
            String preferredLanguage
    ) {
    }

    public record LoginRequest(
            @NotBlank @Email String email,
            @NotBlank String password,
            String establishmentCode
    ) {
    }

    public record RefreshRequest(
            @NotBlank String refreshToken
    ) {
    }

    public record UpdatePreferencesRequest(
            @NotBlank
            @Pattern(regexp = "^(en|fr)$", message = "Preferred UI language must be 'en' or 'fr'")
            String preferredLanguage
    ) {
    }

    public record UserProfileResponse(
            UUID id,
            UUID establishmentId,
            String establishmentCode,
            String establishmentName,
            String email,
            String fullName,
            Role role,
            String preferredLanguage,
            Instant createdAt
    ) {
    }

    public record AuthTokenResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresInSeconds,
            UserProfileResponse user
    ) {
    }

    public record StudentGroupResponse(
            UUID id,
            String code,
            String name,
            String academicYear,
            int memberCount
    ) {
    }

    public record GroupMemberResponse(
            UUID learnerId,
            String email,
            String fullName,
            String preferredLanguage,
            Instant joinedAt
    ) {
    }

    public record GroupMembersDetailResponse(
            StudentGroupResponse group,
            List<GroupMemberResponse> members
    ) {
    }
}
