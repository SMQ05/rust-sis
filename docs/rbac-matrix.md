# RBAC Permission Matrix

## Role Hierarchy

```
Business Owner (Level 6)
    ↓
Campus Head (Level 5) - Read-only aggregate views; add/remove institutes only
    ↓
Institute Owner (Level 4) - Full delegate EXCEPT academic edits
    ↓
Admin (Level 3) - Delegated; can request soft-remove for teachers/students
    ↓
Teacher (Level 2) - Own classes only
    ↓
Parent (Level 1) - Own children only
    ↓
Student (Level 0) - Self only
```

## Permission Matrix

| Resource / Action                              | Business Owner | Campus Head            | Institute Owner               | Admin                          | Teacher                              | Parent                     | Student                          |
|------------------------------------------------|----------------|------------------------|-------------------------------|--------------------------------|--------------------------------------|----------------------------|----------------------------------|
| **Tenants / Subscriptions / Feature Flags**    | CRUD ✅        | ❌                     | ❌                            | ❌                             | ❌                                   | ❌                         | ❌                               |
| **Schools / Institutes**                       | CRUD ✅        | Create/Delete only     | ❌                            | ❌                             | ❌                                   | ❌                         | ❌                               |
| **Users (all roles)**                          | CRUD ✅        | ❌                     | CRUD (delegate to admins)     | CRUD (delegated)               | ❌                                   | ❌                         | ❌                               |
| **Soft Delete / Archive Users**                | ✅             | ❌                     | Approve only                  | Request only                   | ❌                                   | ❌                         | ❌                               |
| **Students – Create / Update (non-academic)**  | ❌             | ❌                     | ✅                            | ✅                             | ❌                                   | ❌                         | ❌                               |
| **Students – Read**                            | ✅             | ✅ (aggregate)         | ✅                            | ✅                             | ✅ (enrolled classes)               | ✅ (own children)          | ✅ (self)                        |
| **Grades / Assignments / MCQs / Homework / Academic Stats – Write** | ❌ | ❌                     | ❌ (read-only enforced)       | ❌                             | ✅ (own class only)                  | ❌                         | ❌                               |
| **Grades / Assignments / MCQs / Homework – Read** | ✅          | ✅ (aggregate)         | ✅ (read-only)                | ✅                             | ✅ (own class)                       | ✅ (own child)             | ✅ (self)                        |
| **Attendance – Record / Create / Update**      | ❌             | ❌                     | ❌                            | ❌                             | ✅ (own class + NFC/biometric only)  | ❌                         | ❌                               |
| **Attendance – Read**                          | ✅             | ✅                     | ✅                            | ✅                             | ✅ (own class)                       | ✅ (own child)             | ✅ (self)                        |
| **Lecture Videos – Upload / Manage**           | ❌             | ❌                     | ❌                            | ❌                             | ✅                                   | ❌                         | ❌                               |
| **Lecture Videos – Watch / View**              | ❌             | ❌                     | ❌                            | ❌                             | ✅                                   | ❌                         | ✅                               |
| **Assignment Submission – Submit / Upload / Mark as Done** | ❌ | ❌                     | ❌                            | ❌                             | ❌                                   | ❌                         | ✅ (own assignments)             |
| **Assignment Submission – Read (own)**         | ❌             | ❌                     | ❌                            | ❌                             | ❌                                   | ✅ (own child)             | ✅ (self)                        |
| **Assignment Submission – Read (class)**       | ✅             | ✅ (aggregate)         | ✅                            | ✅                             | ✅ (own class)                       | ❌                         | ❌                               |
| **Assignment Submission – Grade / Feedback**   | ❌             | ❌                     | ❌                            | ❌                             | ✅ (own class)                       | ❌                         | ❌                               |
| **Payments / Fees – Make Payment**             | ❌             | ❌                     | ❌                            | ❌                             | ❌                                   | ✅ (own family)            | ✅ (self / family)               |
| **Payments / Fees – Read**                     | ✅             | ✅ (aggregate)         | ✅                            | ✅                             | ❌                                   | ✅ (own)                   | ✅ (self)                        |
| **Notifications – Create / Send**              | ✅             | ❌                     | ✅ (if allowed)               | ✅ (if allowed by Owner)       | ✅                                   | ❌                         | ❌                               |
| **Notification Config / Channels (WhatsApp/SMS keys)** | CRUD ✅ | ❌                     | CRUD ✅                       | ❌                             | ❌                                   | ❌                         | ❌                               |
| **Login Count Monitoring per Account**         | ✅             | ❌                     | ❌                            | ❌                             | ❌                                   | ❌                         | ❌                               |
| **Approvals / Workflows (e.g. removals)**      | Read/Process ✅| ❌                     | Read/Process ✅               | Read only / Request            | ❌                                   | ❌                         | ❌                               |
| **Reports (all types)**                        | ✅             | ✅ (aggregate)         | ✅                            | ✅                             | ✅ (scoped)                          | ✅ (scoped)                | ✅ (self)                        |

## Key Rules & Implementation Notes

### Academic Data Protection (Critical)
- Institute Owner, Campus Head, Admin, Business Owner: **No write access** to grades, assignments, MCQs, homework, academic stats (read-only enforced via DB row-level security + API middleware).
- Only **Teacher** can create/update academic records for their own classes.

### Attendance Recording Restriction
- **Write access**: Teacher role + hardware (NFC/biometric devices) only.
- API must validate `device_token` or `teacher_jwt` + hardware signature for writes.

### Assignment Submission (Student)
- Students can submit (text, file upload to S3, URL) or mark as done (checkbox).
- Teachers grade/feedback.
- Parents can view child submissions (read-only).

### Lecture Video Access
- Upload/manage → Teacher only.
- Playback/view → Teacher and Student only.

### Payments
- Both **Parent** (family) and **Student** (self/family) can initiate payments via dashboard.

### Notifications
- Teacher can always create/send.
- Admin can create/send **only if Institute Owner enables** the permission for that admin.
- Institute Owner can toggle this per admin.

### Multiple Admins & Delegation
- Institute Owner can create multiple admins.
- Each admin can have different delegated permissions (e.g., Admin A can send notifications, Admin B cannot).

### Soft Delete Policy
- All major entities have `deleted_at` + `deleted_by`.
- Normal queries filter `WHERE deleted_at IS NULL`.
- Institute Owner / Campus Head can view archived records (read-only).

### Login Monitoring
- Business Owner dashboard widget: shows number of unique logins per account (tracked via session/audit logs).
