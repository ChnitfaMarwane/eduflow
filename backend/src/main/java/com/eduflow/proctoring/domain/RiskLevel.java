package com.eduflow.proctoring.domain;

public enum RiskLevel {
    GREEN,
    AMBER,
    RED;

    public static RiskLevel fromScore(int score) {
        if (score >= 65) return RED;
        if (score >= 30) return AMBER;
        return GREEN;
    }
}
