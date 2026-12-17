package com.eduflow.proctoring.domain;

public enum IncidentType {
    FULLSCREEN_EXIT,
    TAB_SWITCH,
    FOCUS_LOSS,
    COPY_ATTEMPT,
    PASTE_ATTEMPT,
    CONTEXT_MENU,
    NETWORK_OFFLINE,
    NETWORK_RECONNECTED;

    public IncidentSeverity defaultSeverity() {
        return switch (this) {
            case TAB_SWITCH, FULLSCREEN_EXIT, PASTE_ATTEMPT -> IncidentSeverity.HIGH;
            case FOCUS_LOSS, COPY_ATTEMPT, CONTEXT_MENU -> IncidentSeverity.MEDIUM;
            case NETWORK_OFFLINE, NETWORK_RECONNECTED -> IncidentSeverity.LOW;
        };
    }
}
