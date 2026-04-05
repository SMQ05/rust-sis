# SIS Compliance Checklist

This document tracks compliance requirements for FERPA, GDPR, HIPAA, and Ed-Fi standards.

---

## FERPA (Family Educational Rights and Privacy Act)

- [ ] Student education records accessible only to authorized personnel
- [ ] Parents/guardians can inspect and review their child's records
- [ ] Written consent required before disclosing PII from education records
- [ ] Annual notification of FERPA rights to parents/students
- [ ] Record of each disclosure maintained in audit log
- [ ] Directory information opt-out mechanism
- [ ] Legitimate educational interest policy enforced via RBAC
- [ ] Data retention and destruction policy documented
- [ ] Third-party vendor agreements include FERPA provisions

## GDPR (General Data Protection Regulation)

- [ ] Lawful basis for processing documented for each data category
- [ ] Privacy notice provided at point of data collection
- [ ] Right to access (data subject can request all stored data)
- [ ] Right to rectification (data subject can correct inaccurate data)
- [ ] Right to erasure ("right to be forgotten") implementation
- [ ] Right to data portability (export data in machine-readable format)
- [ ] Data Protection Impact Assessment (DPIA) completed
- [ ] Data Processing Agreement (DPA) with all sub-processors
- [ ] Breach notification process (72-hour requirement)
- [ ] Data Protection Officer (DPO) designated
- [ ] Consent management for optional processing
- [ ] Cross-border data transfer safeguards (if applicable)
- [ ] Records of processing activities maintained

## HIPAA (Health Insurance Portability and Accountability Act)

- [ ] Protected Health Information (PHI) encrypted at rest and in transit
- [ ] Health records isolated with strict access controls (Nurse role only)
- [ ] Minimum necessary standard enforced (teachers see alerts only, not full records)
- [ ] Business Associate Agreements (BAA) with cloud providers
- [ ] Audit trail for all PHI access
- [ ] Employee training on HIPAA requirements
- [ ] Incident response plan for PHI breaches
- [ ] Physical safeguards for any on-premise health data
- [ ] Automatic session timeout for health module access
- [ ] PHI disposal procedures documented

## Ed-Fi Data Standard

- [ ] Ed-Fi REST API endpoints for data exchange
- [ ] Student demographics mapped to Ed-Fi Student entity
- [ ] Enrollment data mapped to Ed-Fi StudentSchoolAssociation
- [ ] Course data mapped to Ed-Fi Course and CourseOffering
- [ ] Grade data mapped to Ed-Fi Grade entity
- [ ] Attendance mapped to Ed-Fi StudentSchoolAttendanceEvent
- [ ] Staff data mapped to Ed-Fi Staff entity
- [ ] OneRoster CSV export support
- [ ] Ed-Fi ODS/API integration testing
- [ ] Data validation against Ed-Fi descriptors

## Technical Controls

### Authentication & Authorization
- [ ] Multi-factor authentication support
- [ ] Role-based access control (13 roles) enforced at API level
- [ ] Row-Level Security (RLS) enforced at database level
- [ ] Session management with secure token handling
- [ ] Password complexity requirements enforced
- [ ] Account lockout after failed attempts
- [ ] Impersonation audit trail with mandatory reason field

### Data Protection
- [ ] TLS 1.2+ for all data in transit
- [ ] AES-256 encryption for sensitive data at rest
- [ ] Database connection encryption (SSL mode required)
- [ ] Secure key management (no secrets in source code)
- [ ] PII field-level encryption where required
- [ ] Automated data backup with encryption

### Audit & Monitoring
- [ ] All data access logged with user, timestamp, and action
- [ ] Audit log entries include mandatory reason field
- [ ] Audit logs are immutable (append-only)
- [ ] Real-time alerting for suspicious access patterns
- [ ] Regular audit log review process
- [ ] Log retention policy (minimum 7 years for education records)

### Infrastructure
- [ ] Security headers configured (CSP, HSTS, X-Frame-Options)
- [ ] Input validation on all API endpoints
- [ ] SQL injection prevention (parameterized queries via SQLx)
- [ ] XSS prevention (Content Security Policy)
- [ ] CSRF protection
- [ ] Rate limiting on authentication endpoints
- [ ] DDoS protection
- [ ] Regular dependency vulnerability scanning

---

## Compliance Review Schedule

| Review Type | Frequency | Responsible |
|-------------|-----------|-------------|
| Access control audit | Monthly | Security Lead |
| Penetration testing | Quarterly | External Vendor |
| FERPA compliance review | Annually | PM + Legal |
| GDPR compliance review | Annually | DPO + Legal |
| HIPAA risk assessment | Annually | Security Lead |
| Ed-Fi data validation | Per release | QA Team |
| Incident response drill | Semi-annually | All Teams |
