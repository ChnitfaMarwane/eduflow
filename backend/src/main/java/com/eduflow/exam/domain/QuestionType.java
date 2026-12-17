package com.eduflow.exam.domain;

public enum QuestionType {
    SINGLE_CHOICE,
    MULTIPLE_CHOICE,
    TRUE_FALSE,
    FILL_IN_BLANK,
    MATCHING,
    FREE_TEXT,
    CODE,
    FILE_UPLOAD;

    public boolean isAutoGradable() {
        return this == SINGLE_CHOICE
                || this == MULTIPLE_CHOICE
                || this == TRUE_FALSE
                || this == FILL_IN_BLANK
                || this == MATCHING;
    }
}
