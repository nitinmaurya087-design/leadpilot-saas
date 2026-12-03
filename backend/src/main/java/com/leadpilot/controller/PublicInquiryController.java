package com.leadpilot.controller;

import com.leadpilot.domain.PublicInquiryEntity;
import com.leadpilot.repository.PublicInquiryRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.Locale;
import java.util.Map;

@RestController
@RequestMapping("/api/v1/public")
public class PublicInquiryController {

    private final PublicInquiryRepository inquiryRepository;

    public PublicInquiryController(PublicInquiryRepository inquiryRepository) {
        this.inquiryRepository = inquiryRepository;
    }

    public record InquiryRequest(
        @NotBlank @Size(max = 40) String inquiryType,
        @NotBlank @Size(max = 200) String fullName,
        @Email @NotBlank @Size(max = 255) String email,
        @Size(max = 150) String industry,
        @Size(max = 200) String subject,
        @Size(max = 4000) String message,
        @Size(max = 4000) String workflowGoals,
        @Size(max = 120) String sourcePage,
        @Size(max = 200) String website
    ) {}

    @PostMapping("/inquiries")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> submitInquiry(@Valid @RequestBody InquiryRequest req) {
        if (req.website() != null && !req.website().isBlank()) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid inquiry submission.");
        }

        String normalizedType = req.inquiryType().trim().toUpperCase(Locale.ROOT);
        if (!normalizedType.matches("^[A-Z0-9_]{2,40}$")) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Invalid inquiry type.");
        }

        String cleanName = sanitizeText(req.fullName(), 200);
        String cleanEmail = sanitizeText(req.email(), 255).toLowerCase(Locale.ROOT);
        String cleanIndustry = req.industry() != null && !req.industry().isBlank() ? sanitizeText(req.industry(), 150) : null;
        String cleanSubject = req.subject() != null && !req.subject().isBlank() ? sanitizeText(req.subject(), 200) : null;
        String cleanMessage = req.message() != null && !req.message().isBlank() ? sanitizeText(req.message(), 4000) : null;
        String cleanGoals = req.workflowGoals() != null && !req.workflowGoals().isBlank() ? sanitizeText(req.workflowGoals(), 4000) : null;

        if ("CONTACT".equals(normalizedType) && cleanMessage == null && cleanGoals == null) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Please include a message describing how we can help.");
        }

        String storedDetails;
        if (cleanSubject != null && cleanMessage != null) {
            storedDetails = "[Subject: " + cleanSubject + "]\n\n" + cleanMessage;
        } else if (cleanMessage != null) {
            storedDetails = cleanMessage;
        } else if (cleanSubject != null && cleanGoals != null) {
            storedDetails = "[Subject: " + cleanSubject + "]\n\n" + cleanGoals;
        } else {
            storedDetails = cleanGoals != null ? cleanGoals : cleanSubject;
        }

        String cleanSource = req.sourcePage() != null && !req.sourcePage().isBlank()
            ? sanitizeText(req.sourcePage(), 120)
            : "website";

        PublicInquiryEntity entity = new PublicInquiryEntity();
        entity.setInquiryType(normalizedType);
        entity.setFullName(cleanName);
        entity.setEmail(cleanEmail);
        entity.setIndustry(cleanIndustry);
        entity.setWorkflowGoals(storedDetails);
        entity.setSourcePage(cleanSource);
        entity.setStatus("RECEIVED");
        entity = inquiryRepository.save(entity);

        return Map.of(
            "id", entity.getId().toString(),
            "inquiryType", entity.getInquiryType(),
            "status", entity.getStatus(),
            "createdAt", entity.getCreatedAt().toString(),
            "message", "Your inquiry has been saved. We will respond via your contact email once reviewed."
        );
    }

    private String sanitizeText(String value, int maxLen) {
        if (value == null) return "";
        String cleaned = value.replaceAll("[\\p{Cntrl}&&[^\r\n\t]]", "").trim();
        return cleaned.length() > maxLen ? cleaned.substring(0, maxLen) : cleaned;
    }
}
