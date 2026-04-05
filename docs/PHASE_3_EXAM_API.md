# Phase 3: Examination Module API Documentation

## Overview
Complete examination management system with exam scheduling, marks entry, grading, and report card generation.

## Database Schema

### Tables Created
- `exam_types` - Types of exams (Midterm, Final, Quiz, etc.)
- `exams` - Exam definitions and status
- `exam_schedules` - Subject-wise exam schedules
- `grade_scales` - Grading system (A+ to F)
- `marks` - Student marks/grades
- `report_cards` - Consolidated student results
- `report_card_subjects` - Subject-wise marks in report cards

### Sample Data
- 7 Exam Types (First Term, Mid Year, Second Term, Final, Quiz, Unit Test, Assignment)
- 2 Exams (First Term 2024, Mid Year 2024)
- 5 Exam Schedules for Class 1
- 10 Grade Scales (A+ to F with grade points)
- 25 Marks entries
- 25 Students
- 20 Staff members

## API Endpoints

### Exam Management

#### List Exams
```
GET /api/v1/exams?page=1&limit=50&academic_year_id=&exam_type_id=&status=
```
Response: Array of ExamDetail objects

#### Create Exam
```
POST /api/v1/exams
{
  "exam_type_id": "uuid",
  "name": "First Term Examination 2024",
  "code": "FT-2024",
  "description": "First terminal exam",
  "start_date": "2024-03-16",
  "end_date": "2024-03-23",
  "pass_percentage": "40.00"
}
```

#### Get/Update/Delete Exam
```
GET    /api/v1/exams/:id
PUT    /api/v1/exams/:id
DELETE /api/v1/exams/:id
```

#### Exam Summary & Statistics
```
GET /api/v1/exams/:id/summary
GET /api/v1/exams/:id/statistics
```

#### Publish Results
```
POST /api/v1/exams/:id/publish
{
  "publish_date": "2024-03-25T10:00:00Z"
}
```

### Exam Schedules

#### List/Create Schedules
```
GET  /api/v1/exam-schedules?exam_id=&class_id=&section_id=&subject_id=
POST /api/v1/exam-schedules
{
  "exam_id": "uuid",
  "class_id": "uuid",
  "section_id": "uuid",
  "subject_id": "uuid",
  "exam_date": "2024-03-16",
  "start_time": "08:00",
  "end_time": "10:00",
  "room_number": "Room 101",
  "invigilator_id": "uuid",
  "total_marks": "100.00",
  "passing_marks": "40.00",
  "instructions": "Bring your own stationery"
}
```

#### Update/Delete Schedule
```
PUT    /api/v1/exam-schedules/:id
DELETE /api/v1/exam-schedules/:id
```

### Grade Scales

#### List/Create Grade Scales
```
GET  /api/v1/grade-scales
POST /api/v1/grade-scales
{
  "name": "A+",
  "grade_point": "4.00",
  "min_percentage": "90.00",
  "max_percentage": "100.00",
  "description": "Outstanding",
  "is_passing_grade": true,
  "display_order": 1
}
```

### Marks Entry

#### List Marks
```
GET /api/v1/marks?exam_id=&student_id=&subject_id=&class_id=&section_id=
```

#### Create Single Mark
```
POST /api/v1/marks
{
  "exam_schedule_id": "uuid",
  "student_id": "uuid",
  "class_id": "uuid",
  "section_id": "uuid",
  "subject_id": "uuid",
  "theory_marks": "85.00",
  "practical_marks": "15.00",
  "total_marks": "100.00",
  "remarks": "Excellent work",
  "is_absent": false
}
```

#### Bulk Marks Entry
```
POST /api/v1/marks/bulk
{
  "exam_id": "uuid",
  "subject_id": "uuid",
  "class_id": "uuid",
  "section_id": "uuid",
  "marks": [
    {
      "student_id": "uuid",
      "theory_marks": "85.00",
      "practical_marks": "15.00",
      "total_marks": "100.00",
      "remarks": "",
      "is_absent": false
    }
  ]
}
```

### Report Cards

#### List Report Cards
```
GET /api/v1/report-cards?exam_id=&student_id=&class_id=
```

#### Get Report Card
```
GET /api/v1/report-cards/:id
```

#### Generate Report Cards
```
POST /api/v1/report-cards/generate
{
  "exam_id": "uuid",
  "class_id": "uuid",
  "section_id": "uuid"
}
```

## Grade Scale Reference

| Grade | Grade Point | Min % | Max % | Description    | Pass |
|-------|-------------|-------|-------|----------------|------|
| A+    | 4.00        | 90    | 100   | Outstanding    | Yes  |
| A     | 3.75        | 85    | 89.99 | Excellent      | Yes  |
| A-    | 3.50        | 80    | 84.99 | Very Good      | Yes  |
| B+    | 3.25        | 75    | 79.99 | Good           | Yes  |
| B     | 3.00        | 70    | 74.99 | Above Average  | Yes  |
| B-    | 2.75        | 65    | 69.99 | Average        | Yes  |
| C+    | 2.50        | 60    | 64.99 | Below Average  | Yes  |
| C     | 2.25        | 55    | 59.99 | Fair           | Yes  |
| D     | 2.00        | 50    | 54.99 | Pass           | Yes  |
| F     | 0.00        | 0     | 49.99 | Fail           | No   |

## Exam Status Workflow

1. **Draft** - Initial creation
2. **Published** - Schedule finalized, visible to students
3. **Ongoing** - Exams in progress
4. **Completed** - All exams done, ready for marks entry
5. **Cancelled** - Exam cancelled

## Result Publication Workflow

1. Create Exam (status: draft)
2. Create Exam Schedules
3. Change status to published
4. Enter marks (single or bulk)
5. Generate Report Cards
6. Publish Results

## Key Features

- ✅ Automatic grade calculation based on percentage
- ✅ Automatic pass/fail determination
- ✅ Bulk marks entry for efficiency
- ✅ Report card generation with rankings
- ✅ Class and section-wise rankings
- ✅ Subject-wise statistics
- ✅ Exam summary statistics
- ✅ Result publication workflow
- ✅ Parent acknowledgement tracking
