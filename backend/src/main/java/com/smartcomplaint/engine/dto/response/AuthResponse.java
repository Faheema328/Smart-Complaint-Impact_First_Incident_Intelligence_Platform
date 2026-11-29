package com.smartcomplaint.engine.dto.response;

public class AuthResponse {
    private String accessToken;
    private String tokenType = "Bearer";
    private long expiresInSeconds;
    private UserSummaryResponse user;

    public AuthResponse() {}

    public AuthResponse(String accessToken, long expiresInSeconds, UserSummaryResponse user) {
        this.accessToken = accessToken;
        this.tokenType = "Bearer";
        this.expiresInSeconds = expiresInSeconds;
        this.user = user;
    }

    public String getAccessToken() { return accessToken; }
    public void setAccessToken(String accessToken) { this.accessToken = accessToken; }

    public String getTokenType() { return tokenType; }
    public void setTokenType(String tokenType) { this.tokenType = tokenType; }

    public long getExpiresInSeconds() { return expiresInSeconds; }
    public void setExpiresInSeconds(long expiresInSeconds) { this.expiresInSeconds = expiresInSeconds; }

    public UserSummaryResponse getUser() { return user; }
    public void setUser(UserSummaryResponse user) { this.user = user; }
}
