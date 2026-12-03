package com.leadpilot.controller;

import com.leadpilot.domain.PublicInquiryEntity;
import com.leadpilot.repository.PublicInquiryRepository;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/public")
public class PublicInquiryController {

    private final PublicInquiryRepository inquiryRepository;

    public PublicInquiryController(PublicInquiryRepository inquiryRepository) {
        this.inquiryRepository = inquiryRepository;
    }

    public record InquiryRequest(
        @NotBlank String inquiryType,
        @NotBlank String fullName,
        @Email @NotBlank String email,
        String industry,
        String workflowGoals,
        String sourcePage
    ) {}

    @PostMapping("/inquiries")
    @ResponseStatus(HttpStatus.CREATED)
    public Map<String, Object> submitInquiry(@Valid @RequestBody InquiryRequest req) {
        PublicInquiryEntity entity = new PublicInquiryEntity();
        entity.setInquiryType(req.inquiryType().trim().toUpperCase());
        entity.setFullName(req.fullName().trim());
        entity.setEmail(req.email().trim().toLowerCase());
        entity.setIndustry(req.industry() != null ? req.industry().trim() : null);
        entity.setWorkflowGoals(req.workflowGoals() != null ? req.workflowGoals().trim() : null);
        entity.setSourcePage(req.sourcePage() != null && !req.sourcePage().isBlank() ? req.sourcePage().trim() : "website");
        entity.setStatus("RECEIVED");
        entity = inquiryRepository.save(entity);

        return Map.of(
            "id", entity.getId().toString(),
            "inquiryType", entity.getInquiryType(),
            "status", entity.getStatus(),
            "createdAt", entity.getCreatedAt().toString()
        );
    }
}
