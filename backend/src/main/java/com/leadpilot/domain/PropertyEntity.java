package com.leadpilot.domain;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "properties")
public class PropertyEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "workspace_id", nullable = false)
    private UUID workspaceId;

    @Column(nullable = false)
    private String title;

    @Column(name = "property_type", nullable = false)
    private String propertyType;

    @Column(nullable = false)
    private String location;

    @Column(nullable = false)
    private String neighborhood;

    @Column(nullable = false, precision = 14, scale = 2)
    private BigDecimal price = BigDecimal.ZERO;

    @Column(name = "area_sq_ft", nullable = false)
    private int areaSqFt;

    private Integer bedrooms;
    private Integer bathrooms;

    @Column(nullable = false)
    private String status = "ACTIVE";

    @Column(name = "listing_side", nullable = false)
    private String listingSide = "SELLER_REPRESENTATION";

    @Column(name = "owner_lead_id")
    private UUID ownerLeadId;

    @Column(name = "is_demo", nullable = false)
    private boolean demo = false;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public UUID getId() { return id; }
    public UUID getWorkspaceId() { return workspaceId; }
    public void setWorkspaceId(UUID workspaceId) { this.workspaceId = workspaceId; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getPropertyType() { return propertyType; }
    public void setPropertyType(String propertyType) { this.propertyType = propertyType; }
    public String getLocation() { return location; }
    public void setLocation(String location) { this.location = location; }
    public String getNeighborhood() { return neighborhood; }
    public void setNeighborhood(String neighborhood) { this.neighborhood = neighborhood; }
    public BigDecimal getPrice() { return price; }
    public void setPrice(BigDecimal price) { this.price = price; }
    public int getAreaSqFt() { return areaSqFt; }
    public void setAreaSqFt(int areaSqFt) { this.areaSqFt = areaSqFt; }
    public Integer getBedrooms() { return bedrooms; }
    public void setBedrooms(Integer bedrooms) { this.bedrooms = bedrooms; }
    public Integer getBathrooms() { return bathrooms; }
    public void setBathrooms(Integer bathrooms) { this.bathrooms = bathrooms; }
    public String getStatus() { return status; }
    public void setStatus(String status) { this.status = status; }
    public String getListingSide() { return listingSide; }
    public void setListingSide(String listingSide) { this.listingSide = listingSide; }
    public UUID getOwnerLeadId() { return ownerLeadId; }
    public void setOwnerLeadId(UUID ownerLeadId) { this.ownerLeadId = ownerLeadId; }
    public boolean isDemo() { return demo; }
    public void setDemo(boolean demo) { this.demo = demo; }
}
