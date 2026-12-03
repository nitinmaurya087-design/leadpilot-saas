package com.leadpilot.repository;

import com.leadpilot.domain.PublicInquiryEntity;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface PublicInquiryRepository extends JpaRepository<PublicInquiryEntity, UUID> {
    List<PublicInquiryEntity> findTop50ByOrderByCreatedAtDesc();
}
