package com.leadpilot.adapter;

/**
 * Shared dispatch outcome contract used by real external channel transports
 * (SMTP, Gmail OAuth, Microsoft Graph, Meta WhatsApp Cloud API, Twilio).
 */
public interface ProviderAdapters {
    record DispatchResult(
        boolean simulated,
        boolean success,
        String providerName,
        String providerMessageId,
        String detail
    ) {}
}
