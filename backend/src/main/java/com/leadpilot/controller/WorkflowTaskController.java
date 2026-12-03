package com.leadpilot.controller;

import com.leadpilot.domain.*;
import com.leadpilot.repository.*;
import com.leadpilot.security.TenantContext;
import com.leadpilot.service.AuditService;
import jakarta.transaction.Transactional;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.time.Instant;
import java.util.*;

@RestController
@RequestMapping("/api/v1")
public class WorkflowTaskController {
    private final WorkflowRepository workflowRepository;
    private final WorkflowVersionRepository workflowVersionRepository;
    private final WorkflowExecutionRepository workflowExecutionRepository;
    private final TaskRepository taskRepository;
    private final MeetingRepository meetingRepository;
    private final LeadRepository leadRepository;
    private final UserRepository userRepository;
    private final AuditService auditService;

    public WorkflowTaskController(
        WorkflowRepository workflowRepository,
        WorkflowVersionRepository workflowVersionRepository,
        WorkflowExecutionRepository workflowExecutionRepository,
        TaskRepository taskRepository,
        MeetingRepository meetingRepository,
        LeadRepository leadRepository,
        UserRepository userRepository,
        AuditService auditService
    ) {
        this.workflowRepository = workflowRepository;
        this.workflowVersionRepository = workflowVersionRepository;
        this.workflowExecutionRepository = workflowExecutionRepository;
        this.taskRepository = taskRepository;
        this.meetingRepository = meetingRepository;
        this.leadRepository = leadRepository;
        this.userRepository = userRepository;
        this.auditService = auditService;
    }

    public record WorkflowStatusRequest(@NotBlank String status) {}
    public record CreateTaskRequest(@NotBlank String title, String description, String priority, String dueAt, UUID leadId) {}
    public record PatchTaskRequest(@NotBlank String status) {}
    public record CreateMeetingRequest(@NotBlank String title, UUID leadId, @NotBlank String startAt, @NotBlank String endAt, String locationOrLink, String notes) {}

    @GetMapping("/workflows")
    public Map<String, Object> listWorkflows() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> items = workflowRepository.findByWorkspaceIdOrderByCreatedAtDesc(workspaceId)
            .stream().map(this::toWorkflowMap).toList();
        return Map.of("items", items);
    }

    @PatchMapping("/workflows/{id}/status")
    @Transactional
    public Map<String, Object> toggleWorkflowStatus(@PathVariable UUID id, @Valid @RequestBody WorkflowStatusRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("CAMPAIGNS_WRITE permission required");
        }
        WorkflowEntity wf = workflowRepository.findByIdAndWorkspaceId(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workflow not found"));
        wf.setStatus(req.status());
        wf.setLastExecutedAt(Instant.now());
        wf = workflowRepository.save(wf);
        auditService.record(ctx, "WORKFLOW_STATUS_CHANGED", "WORKFLOW", wf.getId().toString());
        return toWorkflowMap(wf);
    }

    @PostMapping("/workflows/{id}/execute")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> executeWorkflow(@PathVariable UUID id, @RequestBody(required = false) Map<String, Object> body) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("CAMPAIGNS_WRITE permission required");
        }
        WorkflowEntity wf = workflowRepository.findByIdAndWorkspaceId(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workflow not found"));
        boolean simulateFailure = body != null && Boolean.TRUE.equals(body.get("simulateFailure"));
        WorkflowExecutionEntity exec = new WorkflowExecutionEntity();
        exec.setWorkspaceId(ctx.workspaceId());
        exec.setWorkflowId(wf.getId());
        exec.setStatus(simulateFailure ? "FAILED" : "COMPLETED");
        exec.setStartedAt(Instant.now());
        exec = workflowExecutionRepository.save(exec);

        wf.setLastExecutedAt(exec.getStartedAt());
        workflowRepository.save(wf);
        auditService.record(ctx, simulateFailure ? "WORKFLOW_EXECUTION_FAILED" : "WORKFLOW_EXECUTED", "WORKFLOW_EXECUTION", exec.getId().toString());
        return toExecutionMap(exec, wf.getName());
    }

    @GetMapping("/workflows/{id}/executions")
    public Map<String, Object> listWorkflowExecutions(@PathVariable UUID id) {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        WorkflowEntity wf = workflowRepository.findByIdAndWorkspaceId(id, workspaceId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workflow not found"));
        List<Map<String, Object>> items = workflowExecutionRepository.findByWorkspaceIdAndWorkflowIdOrderByStartedAtDesc(workspaceId, id)
            .stream()
            .map(e -> toExecutionMap(e, wf.getName()))
            .toList();
        return Map.of("items", items);
    }

    @PostMapping("/workflows/executions/{execId}/retry")
    @Transactional
    public Map<String, Object> retryWorkflowExecution(@PathVariable UUID execId) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("CAMPAIGNS_WRITE")) {
            throw new SecurityException("CAMPAIGNS_WRITE permission required");
        }
        WorkflowExecutionEntity exec = workflowExecutionRepository.findByIdAndWorkspaceId(execId, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Workflow execution not found"));
        exec.setStatus("COMPLETED");
        exec.setStartedAt(Instant.now());
        exec = workflowExecutionRepository.save(exec);

        Optional<WorkflowEntity> wf = workflowRepository.findByIdAndWorkspaceId(exec.getWorkflowId(), ctx.workspaceId());
        wf.ifPresent(w -> {
            w.setLastExecutedAt(Instant.now());
            workflowRepository.save(w);
        });
        auditService.record(ctx, "WORKFLOW_EXECUTION_RETRIED", "WORKFLOW_EXECUTION", exec.getId().toString());
        return toExecutionMap(exec, wf.map(WorkflowEntity::getName).orElse("Workflow"));
    }

    @GetMapping("/tasks-meetings")
    public Map<String, Object> listTasksAndMeetings() {
        UUID workspaceId = TenantContext.requireWorkspaceId();
        List<Map<String, Object>> tasks = taskRepository.findByWorkspaceIdOrderByDueAtAsc(workspaceId)
            .stream().map(this::toTaskMap).toList();
        List<Map<String, Object>> meetings = meetingRepository.findByWorkspaceIdOrderByStartAtAsc(workspaceId)
            .stream().map(this::toMeetingMap).toList();
        return Map.of("tasks", tasks, "meetings", meetings);
    }

    @PostMapping("/tasks")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createTask(@Valid @RequestBody CreateTaskRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TASKS_WRITE")) {
            throw new SecurityException("TASKS_WRITE permission required");
        }
        TaskEntity task = new TaskEntity();
        task.setWorkspaceId(ctx.workspaceId());
        task.setLeadId(req.leadId());
        task.setAssignedUserId(ctx.userId());
        task.setTitle(req.title().trim());
        task.setDescription(req.description() != null ? req.description().trim() : "");
        task.setPriority(req.priority() != null && !req.priority().isBlank() ? req.priority() : "MEDIUM");
        task.setStatus("OPEN");
        if (req.dueAt() != null && !req.dueAt().isBlank()) {
            try {
                task.setDueAt(Instant.parse(req.dueAt()));
            } catch (Exception ignored) {}
        }
        task = taskRepository.save(task);
        auditService.record(ctx, "TASK_CREATED", "TASK", task.getId().toString());
        return toTaskMap(task);
    }

    @PatchMapping("/tasks/{id}")
    @Transactional
    public Map<String, Object> patchTask(@PathVariable UUID id, @Valid @RequestBody PatchTaskRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TASKS_WRITE")) {
            throw new SecurityException("TASKS_WRITE permission required");
        }
        TaskEntity task = taskRepository.findByIdAndWorkspaceId(id, ctx.workspaceId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Task not found"));
        task.setStatus(req.status());
        task = taskRepository.save(task);
        return toTaskMap(task);
    }

    @PostMapping("/meetings")
    @ResponseStatus(HttpStatus.CREATED)
    @Transactional
    public Map<String, Object> createMeeting(@Valid @RequestBody CreateMeetingRequest req) {
        TenantContext.AuthenticatedContext ctx = TenantContext.get();
        if (!ctx.hasPermission("TASKS_WRITE")) {
            throw new SecurityException("TASKS_WRITE permission required");
        }
        MeetingEntity meeting = new MeetingEntity();
        meeting.setWorkspaceId(ctx.workspaceId());
        meeting.setLeadId(req.leadId());
        meeting.setTitle(req.title().trim());
        meeting.setStartAt(Instant.parse(req.startAt()));
        meeting.setEndAt(Instant.parse(req.endAt()));
        meeting.setAttendees(List.of(ctx.email()));
        meeting.setLocationOrLink(req.locationOrLink() != null && !req.locationOrLink().isBlank()
            ? req.locationOrLink() : "Workspace Calendar (Internal)");
        meeting.setNotes(req.notes() != null ? req.notes() : "");
        meeting.setProvider("WorkspaceCalendar");
        meeting.setSimulated(true);
        meeting = meetingRepository.save(meeting);
        auditService.record(ctx, "MEETING_CREATED", "MEETING", meeting.getId().toString());
        return toMeetingMap(meeting);
    }

    private Map<String, Object> toWorkflowMap(WorkflowEntity wf) {
        Optional<WorkflowVersionEntity> ver = workflowVersionRepository.findFirstByWorkflowIdOrderByVersionNumberDesc(wf.getId());
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", wf.getId().toString());
        out.put("workspaceId", wf.getWorkspaceId().toString());
        out.put("name", wf.getName());
        out.put("description", wf.getDescription());
        out.put("status", wf.getStatus());
        out.put("version", wf.getVersion());
        out.put("nodes", ver.map(WorkflowVersionEntity::getNodesJson).orElse(List.of()));
        out.put("edges", ver.map(WorkflowVersionEntity::getEdgesJson).orElse(List.of()));
        out.put("lastExecutedAt", wf.getLastExecutedAt() != null ? wf.getLastExecutedAt().toString() : null);
        return out;
    }

    private Map<String, Object> toExecutionMap(WorkflowExecutionEntity exec, String workflowName) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", exec.getId().toString());
        out.put("workspaceId", exec.getWorkspaceId().toString());
        out.put("workflowId", exec.getWorkflowId().toString());
        out.put("workflowName", workflowName);
        out.put("status", exec.getStatus());
        out.put("startedAt", exec.getStartedAt().toString());
        return out;
    }

    private Map<String, Object> toTaskMap(TaskEntity t) {
        String leadName = t.getLeadId() != null
            ? leadRepository.findById(t.getLeadId()).map(LeadEntity::getFullName).orElse(null)
            : null;
        String assignee = t.getAssignedUserId() != null
            ? userRepository.findById(t.getAssignedUserId()).map(UserEntity::getFullName).orElse("Advisor")
            : "Advisor";

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", t.getId().toString());
        out.put("workspaceId", t.getWorkspaceId().toString());
        out.put("leadId", t.getLeadId() != null ? t.getLeadId().toString() : null);
        out.put("leadName", leadName);
        out.put("title", t.getTitle());
        out.put("description", t.getDescription());
        out.put("priority", t.getPriority());
        out.put("status", t.getStatus());
        out.put("dueAt", t.getDueAt().toString());
        out.put("assignedToName", assignee);
        out.put("recurringRule", t.getRecurringRule());
        return out;
    }

    private Map<String, Object> toMeetingMap(MeetingEntity m) {
        String leadName = m.getLeadId() != null
            ? leadRepository.findById(m.getLeadId()).map(LeadEntity::getFullName).orElse(null)
            : null;
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", m.getId().toString());
        out.put("workspaceId", m.getWorkspaceId().toString());
        out.put("leadId", m.getLeadId() != null ? m.getLeadId().toString() : null);
        out.put("leadName", leadName);
        out.put("title", m.getTitle());
        out.put("startAt", m.getStartAt().toString());
        out.put("endAt", m.getEndAt().toString());
        out.put("timezone", m.getTimezone());
        out.put("attendees", m.getAttendees());
        out.put("locationOrLink", m.getLocationOrLink());
        out.put("status", m.getStatus());
        out.put("notes", m.getNotes());
        out.put("provider", m.getProvider());
        out.put("isSimulated", m.isSimulated());
        return out;
    }
}
