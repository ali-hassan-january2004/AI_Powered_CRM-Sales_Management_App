# Database ERD

```mermaid
erDiagram
  USERS ||--o{ LEADS : "owns (ownerId)"
  USERS ||--o{ LEADS : "creates (createdById)"
  USERS ||--o{ DEALS : owns
  USERS ||--o{ TASKS : "assigned to"
  USERS ||--o{ ACTIVITIES : authors
  USERS ||--o{ DEAL_STAGE_HISTORY : changes
  USERS ||--o{ COMPANIES : creates
  USERS ||--o{ CONTACTS : creates
  COMPANIES ||--o{ CONTACTS : employs
  COMPANIES ||--o{ LEADS : "linked to"
  COMPANIES ||--o{ DEALS : "linked to"
  CONTACTS ||--o{ LEADS : "linked to"
  CONTACTS ||--o{ DEALS : "linked to"
  CONTACTS ||--o{ TASKS : "has"
  LEADS ||--o{ DEALS : "produces"
  LEADS ||--o{ TASKS : "has"
  LEADS ||--o{ ACTIVITIES : "has"
  DEALS ||--o{ TASKS : "has"
  DEALS ||--o{ ACTIVITIES : "has"
  DEALS ||--o{ DEAL_STAGE_HISTORY : "records"

  USERS { uuid id PK string email UK string passwordHash enum role boolean isActive }
  COMPANIES { uuid id PK string name string website string industry uuid createdById FK datetime archivedAt }
  CONTACTS { uuid id PK string name string email UK string phone uuid companyId FK uuid createdById FK }
  LEADS { uuid id PK string name string email enum status enum source enum priority uuid ownerId FK uuid companyId FK uuid contactId FK datetime archivedAt }
  DEALS { uuid id PK string title decimal value enum stage date expectedCloseDate datetime closedAt uuid leadId FK uuid ownerId FK }
  DEAL_STAGE_HISTORY { uuid id PK uuid dealId FK enum fromStage enum toStage uuid changedById FK datetime changedAt }
  TASKS { uuid id PK string title datetime dueDate enum status string automationKey UK uuid assigneeId FK }
  ACTIVITIES { uuid id PK enum type text content uuid authorId FK }
```

CHECK constraints: deals need a company or contact; tasks need a lead, contact or deal;
activities need a lead or deal; deal value is non-negative.
