import React, { useState, useEffect } from 'react';
import { 
  Save, 
  WifiOff, 
  Wifi, 
  Calculator, 
  TrendingUp, 
  AlertCircle,
  Plus,
  Trash2,
  Edit2
} from 'lucide-react';
import { useDatabase } from '../../hooks/useDatabase';
import { useSync } from '../../hooks/useSync';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { format } from 'date-fns';
import { v4 as uuidv4 } from 'uuid';

interface Student {
  id: string;
  student_id: string;
  first_name: string;
  last_name: string;
}

interface Subject {
  id: string;
  name: string;
  code: string;
}

interface GradeEntry {
  id: string;
  student_id: string;
  subject_id: string;
  assessment_type: string;
  score: number;
  max_score: number;
  grade_letter?: string;
  comments?: string;
  date_recorded: string;
}

const assessmentTypes = [
  'Quiz',
  'Test',
  'Midterm',
  'Final',
  'Assignment',
  'Project',
  'Participation',
  'Homework',
];

export default function OfflineGradebook() {
  const { isOnline } = useOnlineStatus();
  const { all, run, get } = useDatabase();
  const { queueChange } = useSync();

  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [subjects, setSubjects] = useState<Subject[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [grades, setGrades] = useState<Record<string, GradeEntry[]>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // New grade form
  const [showForm, setShowForm] = useState(false);
  const [editingGrade, setEditingGrade] = useState<GradeEntry | null>(null);
  const [formData, setFormData] = useState({
    student_id: '',
    assessment_type: 'Test',
    score: 0,
    max_score: 100,
    comments: '',
  });

  useEffect(() => {
    loadClasses();
    loadSubjects();
  }, []);

  useEffect(() => {
    if (selectedClass) {
      loadStudents();
    }
  }, [selectedClass]);

  useEffect(() => {
    if (selectedSubject && students.length > 0) {
      loadGrades();
    }
  }, [selectedSubject, students]);

  const loadClasses = async () => {
    try {
      const result = await all('SELECT id, name FROM classes ORDER BY name');
      setClasses(result || []);
    } catch (error) {
      console.error('Failed to load classes:', error);
    }
  };

  const loadSubjects = async () => {
    try {
      const result = await all('SELECT id, name, code FROM subjects ORDER BY name');
      setSubjects(result || []);
      if (result && result.length > 0) {
        setSelectedSubject(result[0].id);
      }
    } catch (error) {
      console.error('Failed to load subjects:', error);
    }
  };

  const loadStudents = async () => {
    setLoading(true);
    try {
      const result = await all(
        'SELECT id, student_id, first_name, last_name FROM students WHERE class_id = ? ORDER BY last_name, first_name',
        [selectedClass]
      );
      setStudents(result || []);
    } catch (error) {
      console.error('Failed to load students:', error);
    } finally {
      setLoading(false);
    }
  };

  const loadGrades = async () => {
    try {
      const result = await all(
        'SELECT * FROM grades WHERE subject_id = ?',
        [selectedSubject]
      );

      const gradesMap: Record<string, GradeEntry[]> = {};
      for (const grade of result || []) {
        if (!gradesMap[grade.student_id]) {
          gradesMap[grade.student_id] = [];
        }
        gradesMap[grade.student_id].push(grade);
      }
      setGrades(gradesMap);
    } catch (error) {
      console.error('Failed to load grades:', error);
    }
  };

  const calculateGradeLetter = (score: number, maxScore: number): string => {
    const percentage = (score / maxScore) * 100;
    if (percentage >= 90) return 'A';
    if (percentage >= 80) return 'B';
    if (percentage >= 70) return 'C';
    if (percentage >= 60) return 'D';
    return 'F';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);

    try {
      const currentUser = await window.electronAPI?.database.get('SELECT id FROM users LIMIT 1');
      const recordedBy = currentUser?.id || 'unknown';

      const gradeData = {
        id: editingGrade?.id || uuidv4(),
        student_id: formData.student_id,
        subject_id: selectedSubject,
        assessment_type: formData.assessment_type,
        score: formData.score,
        max_score: formData.max_score,
        grade_letter: calculateGradeLetter(formData.score, formData.max_score),
        comments: formData.comments,
        date_recorded: new Date().toISOString(),
        recorded_by: recordedBy,
        sync_status: 'pending',
        last_modified: new Date().toISOString(),
      };

      // Save to local database
      await run(
        `INSERT INTO grades (id, student_id, subject_id, assessment_type, score, max_score, 
          grade_letter, comments, date_recorded, recorded_by, sync_status, last_modified)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           score = excluded.score,
           max_score = excluded.max_score,
           grade_letter = excluded.grade_letter,
           comments = excluded.comments,
           sync_status = 'pending',
           last_modified = excluded.last_modified`,
        [
          gradeData.id, gradeData.student_id, gradeData.subject_id, gradeData.assessment_type,
          gradeData.score, gradeData.max_score, gradeData.grade_letter, gradeData.comments,
          gradeData.date_recorded, gradeData.recorded_by, gradeData.sync_status, gradeData.last_modified,
        ]
      );

      // Add to sync queue
      await queueChange('grades', gradeData.id, editingGrade ? 'update' : 'create', gradeData);

      // Update local state
      setGrades(prev => ({
        ...prev,
        [formData.student_id]: [
          ...(prev[formData.student_id] || []).filter(g => g.id !== gradeData.id),
          gradeData,
        ],
      }));

      // Reset form
      setFormData({
        student_id: '',
        assessment_type: 'Test',
        score: 0,
        max_score: 100,
        comments: '',
      });
      setShowForm(false);
      setEditingGrade(null);

    } catch (error) {
      console.error('Failed to save grade:', error);
      alert('Failed to save grade. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (grade: GradeEntry) => {
    if (!confirm('Are you sure you want to delete this grade?')) return;

    try {
      await run('DELETE FROM grades WHERE id = ?', [grade.id]);
      
      // Add delete to sync queue
      await queueChange('grades', grade.id, 'delete', { id: grade.id });

      // Update local state
      setGrades(prev => ({
        ...prev,
        [grade.student_id]: prev[grade.student_id]?.filter(g => g.id !== grade.id) || [],
      }));
    } catch (error) {
      console.error('Failed to delete grade:', error);
      alert('Failed to delete grade. Please try again.');
    }
  };

  const handleEdit = (grade: GradeEntry) => {
    setEditingGrade(grade);
    setFormData({
      student_id: grade.student_id,
      assessment_type: grade.assessment_type,
      score: grade.score,
      max_score: grade.max_score,
      comments: grade.comments || '',
    });
    setShowForm(true);
  };

  const calculateAverage = (studentId: string): number | null => {
    const studentGrades = grades[studentId] || [];
    if (studentGrades.length === 0) return null;
    
    const total = studentGrades.reduce((sum, g) => sum + (g.score / g.max_score) * 100, 0);
    return Math.round(total / studentGrades.length);
  };

  return (
    <div className="offline-gradebook">
      <div className="gradebook-header">
        <div className="header-left">
          <h2>Gradebook</h2>
          <div className={`connection-status ${isOnline ? 'online' : 'offline'}`}>
            {isOnline ? <Wifi size={16} /> : <WifiOff size={16} />}
            <span>{isOnline ? 'Online' : 'Offline'}</span>
          </div>
        </div>

        <div className="header-controls">
          <div className="control-group">
            <label>Class:</label>
            <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
              <option value="">Select Class</option>
              {classes.map(cls => (
                <option key={cls.id} value={cls.id}>{cls.name}</option>
              ))}
            </select>
          </div>

          <div className="control-group">
            <label>Subject:</label>
            <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
              {subjects.map(subj => (
                <option key={subj.id} value={subj.id}>{subj.name}</option>
              ))}
            </select>
          </div>

          <button
            className="add-grade-btn"
            onClick={() => {
              setEditingGrade(null);
              setFormData({
                student_id: '',
                assessment_type: 'Test',
                score: 0,
                max_score: 100,
                comments: '',
              });
              setShowForm(true);
            }}
            disabled={!selectedClass || !selectedSubject}
          >
            <Plus size={16} />
            <span>Add Grade</span>
          </button>
        </div>
      </div>

      {showForm && (
        <div className="grade-form-overlay">
          <div className="grade-form">
            <h3>{editingGrade ? 'Edit Grade' : 'Add Grade'}</h3>
            <form onSubmit={handleSubmit}>
              <div className="form-row">
                <div className="form-group">
                  <label>Student:</label>
                  <select
                    value={formData.student_id}
                    onChange={(e) => setFormData({ ...formData, student_id: e.target.value })}
                    required
                    disabled={!!editingGrade}
                  >
                    <option value="">Select Student</option>
                    {students.map(student => (
                      <option key={student.id} value={student.id}>
                        {student.first_name} {student.last_name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="form-group">
                  <label>Assessment Type:</label>
                  <select
                    value={formData.assessment_type}
                    onChange={(e) => setFormData({ ...formData, assessment_type: e.target.value })}
                    required
                  >
                    {assessmentTypes.map(type => (
                      <option key={type} value={type}>{type}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="form-group">
                  <label>Score:</label>
                  <input
                    type="number"
                    min="0"
                    step="0.1"
                    value={formData.score}
                    onChange={(e) => setFormData({ ...formData, score: parseFloat(e.target.value) || 0 })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Max Score:</label>
                  <input
                    type="number"
                    min="1"
                    step="0.1"
                    value={formData.max_score}
                    onChange={(e) => setFormData({ ...formData, max_score: parseFloat(e.target.value) || 100 })}
                    required
                  />
                </div>

                <div className="form-group">
                  <label>Grade:</label>
                  <span className="calculated-grade">
                    {calculateGradeLetter(formData.score, formData.max_score)}
                  </span>
                </div>
              </div>

              <div className="form-group">
                <label>Comments:</label>
                <textarea
                  value={formData.comments}
                  onChange={(e) => setFormData({ ...formData, comments: e.target.value })}
                  rows={3}
                  placeholder="Optional comments..."
                />
              </div>

              <div className="form-actions">
                <button type="button" className="btn-secondary" onClick={() => setShowForm(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn-primary" disabled={saving}>
                  <Save size={16} />
                  {saving ? 'Saving...' : (editingGrade ? 'Update' : 'Save')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <div className="grades-table-container">
        {loading ? (
          <div className="loading">Loading students...</div>
        ) : students.length === 0 ? (
          <div className="empty">Select a class to view students</div>
        ) : (
          <table className="grades-table">
            <thead>
              <tr>
                <th>Student</th>
                <th>Grades</th>
                <th>Average</th>
              </tr>
            </thead>
            <tbody>
              {students.map(student => {
                const studentGrades = grades[student.id] || [];
                const average = calculateAverage(student.id);
                
                return (
                  <tr key={student.id}>
                    <td>
                      <div className="student-info">
                        <span className="student-name">{student.first_name} {student.last_name}</span>
                        <span className="student-id">{student.student_id}</span>
                      </div>
                    </td>
                    <td>
                      <div className="grade-list">
                        {studentGrades.length === 0 ? (
                          <span className="no-grades">No grades recorded</span>
                        ) : (
                          studentGrades.map(grade => (
                            <div key={grade.id} className="grade-item">
                              <span className="grade-type">{grade.assessment_type}</span>
                              <span className="grade-score">
                                {grade.score}/{grade.max_score}
                              </span>
                              <span className={`grade-letter grade-${grade.grade_letter?.toLowerCase()}`}>
                                {grade.grade_letter}
                              </span>
                              <button 
                                className="grade-action"
                                onClick={() => handleEdit(grade)}
                                title="Edit"
                              >
                                <Edit2 size={14} />
                              </button>
                              <button 
                                className="grade-action delete"
                                onClick={() => handleDelete(grade)}
                                title="Delete"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          ))
                        )}
                      </div>
                    </td>
                    <td>
                      {average !== null ? (
                        <div className="average-cell">
                          <TrendingUp size={16} />
                          <span className="average-score">{average}%</span>
                        </div>
                      ) : (
                        <span className="no-grades">-</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
