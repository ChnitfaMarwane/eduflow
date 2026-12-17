package com.eduflow.curriculum.service;

import com.eduflow.curriculum.domain.GamificationConfig;
import com.eduflow.curriculum.prerequisite.PrerequisiteRule;
import org.springframework.stereotype.Component;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.util.List;

@Component
public class CurriculumJsonCodec {

    private static final TypeReference<List<String>> STRING_LIST_TYPE = new TypeReference<>() {
    };

    private final ObjectMapper objectMapper;

    public CurriculumJsonCodec(ObjectMapper objectMapper) {
        this.objectMapper = objectMapper;
    }

    public GamificationConfig readGamificationConfig(String json) {
        if (json == null || json.isBlank()) {
            return GamificationConfig.fullGame();
        }
        return objectMapper.readValue(json, GamificationConfig.class);
    }

    public String writeGamificationConfig(GamificationConfig config) {
        GamificationConfig safe = config == null ? GamificationConfig.fullGame() : config;
        return objectMapper.writeValueAsString(safe);
    }

    public PrerequisiteRule readPrerequisiteRule(String json) {
        if (json == null || json.isBlank()) {
            return null;
        }
        return objectMapper.readValue(json, PrerequisiteRule.class);
    }

    public String writePrerequisiteRule(PrerequisiteRule rule) {
        if (rule == null) {
            return null;
        }
        return objectMapper.writeValueAsString(rule);
    }

    public List<String> readTakeaways(String json) {
        if (json == null || json.isBlank()) {
            return List.of();
        }
        return objectMapper.readValue(json, STRING_LIST_TYPE);
    }

    public String writeTakeaways(List<String> takeaways) {
        List<String> safe = takeaways == null ? List.of() : takeaways;
        return objectMapper.writeValueAsString(safe);
    }
}
