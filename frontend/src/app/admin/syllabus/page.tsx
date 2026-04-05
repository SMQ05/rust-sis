"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Progress } from "@/components/ui/progress";
import {
  BookOpen,
  Loader2,
  AlertCircle,
  Plus,
  ChevronRight,
  ChevronDown,
  Edit,
  Trash2,
  UserPlus,
  GraduationCap,
  Layers,
  FileText,
  Clock,
  Hash,
} from "lucide-react";

// Types
interface AcademicYear {
  id: string;
  name: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  grades?: Grade[];
}

interface Grade {
  id: string;
  name: string;
  level: number;
  academic_year_id: string;
  subjects?: Subject[];
}

interface Subject {
  id: string;
  name: string;
  code: string;
  grade_id: string;
  teacher_name?: string;
  teacher_id?: string;
  chapters?: Chapter[];
  total_topics?: number;
  completed_topics?: number;
}

interface Chapter {
  id: string;
  name: string;
  order_index: number;
  subject_id: string;
  topics?: Topic[];
}

interface Topic {
  id: string;
  name: string;
  description?: string;
  expected_week: number;
  estimated_hours: number;
  priority: "high" | "medium" | "low";
  status?: "not_started" | "in_progress" | "completed";
  order_index: number;
  chapter_id: string;
}

export default function AdminSyllabusPage() {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [years, setYears] = useState<AcademicYear[]>([]);
  const [selectedYear, setSelectedYear] = useState<string>("");
  const [grades, setGrades] = useState<Grade[]>([]);
  const [expandedGrades, setExpandedGrades] = useState<Set<string>>(new Set());
  const [expandedSubjects, setExpandedSubjects] = useState<Set<string>>(
    new Set()
  );
  const [expandedChapters, setExpandedChapters] = useState<Set<string>>(
    new Set()
  );

  // Dialog states
  const [showAddYear, setShowAddYear] = useState(false);
  const [showAddGrade, setShowAddGrade] = useState(false);
  const [showAddSubject, setShowAddSubject] = useState(false);
  const [showAddChapter, setShowAddChapter] = useState(false);
  const [showAddTopic, setShowAddTopic] = useState(false);
  const [showAssignTeacher, setShowAssignTeacher] = useState(false);
  const [saving, setSaving] = useState(false);

  // Form state
  const [formName, setFormName] = useState("");
  const [formCode, setFormCode] = useState("");
  const [formStartDate, setFormStartDate] = useState("");
  const [formEndDate, setFormEndDate] = useState("");
  const [formLevel, setFormLevel] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formExpectedWeek, setFormExpectedWeek] = useState("");
  const [formEstimatedHours, setFormEstimatedHours] = useState("");
  const [formPriority, setFormPriority] = useState<string>("medium");
  const [formTeacherId, setFormTeacherId] = useState("");

  // Context for adding items
  const [contextGradeId, setContextGradeId] = useState("");
  const [contextSubjectId, setContextSubjectId] = useState("");
  const [contextChapterId, setContextChapterId] = useState("");

  useEffect(() => {
    fetchYears();
  }, []);

  useEffect(() => {
    if (selectedYear) {
      fetchGrades(selectedYear);
    }
  }, [selectedYear]);

  const fetchYears = async () => {
    try {
      setLoading(true);
      const data = await api.get<AcademicYear[]>(endpoints.syllabusAdmin.years);
      const yearsList = Array.isArray(data) ? data : [];
      setYears(yearsList);
      if (yearsList.length > 0) {
        const active = yearsList.find((y) => y.is_active);
        setSelectedYear(active?.id || yearsList[0].id);
      }
    } catch {
      setYears([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchGrades = async (yearId: string) => {
    try {
      const data = await api.get<Grade[]>(
        endpoints.syllabusAdmin.grades.list(yearId)
      );
      setGrades(Array.isArray(data) ? data : []);
    } catch {
      setGrades([]);
    }
  };

  const fetchSubjects = async (gradeId: string) => {
    try {
      const data = await api.get<Subject[]>(
        endpoints.syllabusAdmin.subjects.list(gradeId)
      );
      setGrades((prev) =>
        prev.map((g) =>
          g.id === gradeId
            ? { ...g, subjects: Array.isArray(data) ? data : [] }
            : g
        )
      );
    } catch {
      // Silently fail
    }
  };

  const fetchChapters = async (subjectId: string) => {
    try {
      const data = await api.get<Chapter[]>(
        endpoints.syllabusAdmin.chapters.list(subjectId)
      );
      setGrades((prev) =>
        prev.map((g) => ({
          ...g,
          subjects: g.subjects?.map((s) =>
            s.id === subjectId
              ? { ...s, chapters: Array.isArray(data) ? data : [] }
              : s
          ),
        }))
      );
    } catch {
      // Silently fail
    }
  };

  const fetchTopics = async (chapterId: string) => {
    try {
      const data = await api.get<Topic[]>(
        endpoints.syllabusAdmin.topics.list(chapterId)
      );
      setGrades((prev) =>
        prev.map((g) => ({
          ...g,
          subjects: g.subjects?.map((s) => ({
            ...s,
            chapters: s.chapters?.map((c) =>
              c.id === chapterId
                ? { ...c, topics: Array.isArray(data) ? data : [] }
                : c
            ),
          })),
        }))
      );
    } catch {
      // Silently fail
    }
  };

  const toggleGrade = (gradeId: string) => {
    const newExpanded = new Set(expandedGrades);
    if (newExpanded.has(gradeId)) {
      newExpanded.delete(gradeId);
    } else {
      newExpanded.add(gradeId);
      // Fetch subjects if not loaded
      const grade = grades.find((g) => g.id === gradeId);
      if (!grade?.subjects) {
        fetchSubjects(gradeId);
      }
    }
    setExpandedGrades(newExpanded);
  };

  const toggleSubject = (subjectId: string) => {
    const newExpanded = new Set(expandedSubjects);
    if (newExpanded.has(subjectId)) {
      newExpanded.delete(subjectId);
    } else {
      newExpanded.add(subjectId);
      // Fetch chapters if not loaded
      for (const grade of grades) {
        const subject = grade.subjects?.find((s) => s.id === subjectId);
        if (subject && !subject.chapters) {
          fetchChapters(subjectId);
          break;
        }
      }
    }
    setExpandedSubjects(newExpanded);
  };

  const toggleChapter = (chapterId: string) => {
    const newExpanded = new Set(expandedChapters);
    if (newExpanded.has(chapterId)) {
      newExpanded.delete(chapterId);
    } else {
      newExpanded.add(chapterId);
      // Fetch topics if not loaded
      for (const grade of grades) {
        for (const subject of grade.subjects || []) {
          const chapter = subject.chapters?.find((c) => c.id === chapterId);
          if (chapter && !chapter.topics) {
            fetchTopics(chapterId);
            return;
          }
        }
      }
    }
    setExpandedChapters(newExpanded);
  };

  const resetForm = () => {
    setFormName("");
    setFormCode("");
    setFormStartDate("");
    setFormEndDate("");
    setFormLevel("");
    setFormDescription("");
    setFormExpectedWeek("");
    setFormEstimatedHours("");
    setFormPriority("medium");
    setFormTeacherId("");
  };

  const handleAddYear = async () => {
    if (!formName || !formStartDate || !formEndDate) return;
    setSaving(true);
    try {
      await api.post(endpoints.syllabusAdmin.years, {
        name: formName,
        start_date: formStartDate,
        end_date: formEndDate,
      });
      setShowAddYear(false);
      resetForm();
      await fetchYears();
    } catch (err: any) {
      setError(err?.message || "Failed to create academic year");
    } finally {
      setSaving(false);
    }
  };

  const handleAddGrade = async () => {
    if (!formName || !formLevel) return;
    setSaving(true);
    try {
      await api.post(endpoints.syllabusAdmin.grades.create, {
        name: formName,
        level: parseInt(formLevel),
        academic_year_id: selectedYear,
      });
      setShowAddGrade(false);
      resetForm();
      await fetchGrades(selectedYear);
    } catch (err: any) {
      setError(err?.message || "Failed to create grade");
    } finally {
      setSaving(false);
    }
  };

  const handleAddSubject = async () => {
    if (!formName || !formCode || !contextGradeId) return;
    setSaving(true);
    try {
      await api.post(endpoints.syllabusAdmin.subjects.create, {
        name: formName,
        code: formCode,
        grade_id: contextGradeId,
      });
      setShowAddSubject(false);
      resetForm();
      await fetchSubjects(contextGradeId);
    } catch (err: any) {
      setError(err?.message || "Failed to create subject");
    } finally {
      setSaving(false);
    }
  };

  const handleAddChapter = async () => {
    if (!formName || !contextSubjectId) return;
    setSaving(true);
    try {
      await api.post(endpoints.syllabusAdmin.chapters.create, {
        name: formName,
        subject_id: contextSubjectId,
      });
      setShowAddChapter(false);
      resetForm();
      await fetchChapters(contextSubjectId);
    } catch (err: any) {
      setError(err?.message || "Failed to create chapter");
    } finally {
      setSaving(false);
    }
  };

  const handleAddTopic = async () => {
    if (!formName || !contextChapterId) return;
    setSaving(true);
    try {
      await api.post(endpoints.syllabusAdmin.topics.create, {
        name: formName,
        description: formDescription || undefined,
        expected_week: formExpectedWeek ? parseInt(formExpectedWeek) : undefined,
        estimated_hours: formEstimatedHours
          ? parseFloat(formEstimatedHours)
          : undefined,
        priority: formPriority,
        chapter_id: contextChapterId,
      });
      setShowAddTopic(false);
      resetForm();
      await fetchTopics(contextChapterId);
    } catch (err: any) {
      setError(err?.message || "Failed to create topic");
    } finally {
      setSaving(false);
    }
  };

  const handleAssignTeacher = async () => {
    if (!formTeacherId || !contextSubjectId) return;
    setSaving(true);
    try {
      await api.post(endpoints.syllabusAdmin.subjects.assignTeacher, {
        subject_id: contextSubjectId,
        teacher_id: formTeacherId,
      });
      setShowAssignTeacher(false);
      resetForm();
      // Refresh subjects for the parent grade
      for (const grade of grades) {
        if (grade.subjects?.some((s) => s.id === contextSubjectId)) {
          await fetchSubjects(grade.id);
          break;
        }
      }
    } catch (err: any) {
      setError(err?.message || "Failed to assign teacher");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteYear = async (id: string) => {
    if (!confirm("Delete this academic year and all its data?")) return;
    try {
      await api.delete(endpoints.syllabusAdmin.yearDetail(id));
      await fetchYears();
    } catch (err: any) {
      setError(err?.message || "Failed to delete");
    }
  };

  const handleDeleteGrade = async (id: string) => {
    if (!confirm("Delete this grade and all subjects/chapters?")) return;
    try {
      await api.delete(endpoints.syllabusAdmin.grades.detail(id));
      await fetchGrades(selectedYear);
    } catch (err: any) {
      setError(err?.message || "Failed to delete");
    }
  };

  const handleDeleteSubject = async (id: string, gradeId: string) => {
    if (!confirm("Delete this subject and all chapters/topics?")) return;
    try {
      await api.delete(endpoints.syllabusAdmin.subjects.detail(id));
      await fetchSubjects(gradeId);
    } catch (err: any) {
      setError(err?.message || "Failed to delete");
    }
  };

  const handleDeleteChapter = async (id: string, subjectId: string) => {
    if (!confirm("Delete this chapter and all topics?")) return;
    try {
      await api.delete(endpoints.syllabusAdmin.chapters.detail(id));
      await fetchChapters(subjectId);
    } catch (err: any) {
      setError(err?.message || "Failed to delete");
    }
  };

  const handleDeleteTopic = async (id: string, chapterId: string) => {
    if (!confirm("Delete this topic?")) return;
    try {
      await api.delete(endpoints.syllabusAdmin.topics.detail(id));
      await fetchTopics(chapterId);
    } catch (err: any) {
      setError(err?.message || "Failed to delete");
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case "high":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">High</Badge>
        );
      case "medium":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
            Medium
          </Badge>
        );
      case "low":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            Low
          </Badge>
        );
      default:
        return <Badge variant="secondary">{priority}</Badge>;
    }
  };

  const getStatusBadge = (status?: string) => {
    switch (status) {
      case "completed":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            Completed
          </Badge>
        );
      case "in_progress":
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200">
            In Progress
          </Badge>
        );
      default:
        return (
          <Badge className="bg-slate-100 text-slate-600 border-slate-200">
            Not Started
          </Badge>
        );
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid gap-4 md:grid-cols-3">
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
          <Skeleton className="h-32" />
        </div>
        <Skeleton className="h-96" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            Syllabus Management
          </h1>
          <p className="text-slate-500">
            Manage curriculum structure: years, grades, subjects, chapters, and
            topics
          </p>
        </div>
        <div className="flex gap-2">
          {years.length > 0 && (
            <Select value={selectedYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-[200px]">
                <SelectValue placeholder="Select academic year" />
              </SelectTrigger>
              <SelectContent>
                {years.map((year) => (
                  <SelectItem key={year.id} value={year.id}>
                    {year.name} {year.is_active && "(Active)"}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Button onClick={() => setShowAddYear(true)}>
            <Plus className="w-4 h-4 mr-2" />
            Add Year
          </Button>
        </div>
      </div>

      {error && (
        <Alert variant="destructive">
          <AlertCircle className="w-4 h-4" />
          <AlertDescription>{error}</AlertDescription>
        </Alert>
      )}

      {/* Academic Year Info */}
      {selectedYear && years.length > 0 && (
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center">
                  <BookOpen className="w-5 h-5 text-blue-700" />
                </div>
                <div>
                  <p className="font-semibold text-slate-900">
                    {years.find((y) => y.id === selectedYear)?.name}
                  </p>
                  <p className="text-sm text-slate-500">
                    {grades.length} grade(s) configured
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setShowAddGrade(true);
                  }}
                >
                  <Plus className="w-4 h-4 mr-1" />
                  Add Grade
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Hierarchical Tree View */}
      {grades.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">
              No Grades Configured
            </h3>
            <p className="text-slate-500 mt-1">
              Add grades to start building the curriculum structure.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-2">
          {grades.map((grade) => (
            <Card key={grade.id}>
              <CardContent className="p-0">
                {/* Grade Level */}
                <div
                  className="flex items-center justify-between px-4 py-3 cursor-pointer hover:bg-slate-50 transition-colors"
                  onClick={() => toggleGrade(grade.id)}
                >
                  <div className="flex items-center gap-3">
                    {expandedGrades.has(grade.id) ? (
                      <ChevronDown className="w-5 h-5 text-slate-500" />
                    ) : (
                      <ChevronRight className="w-5 h-5 text-slate-500" />
                    )}
                    <div className="w-8 h-8 rounded bg-indigo-100 flex items-center justify-center">
                      <GraduationCap className="w-4 h-4 text-indigo-700" />
                    </div>
                    <div>
                      <p className="font-medium text-slate-900">{grade.name}</p>
                      <p className="text-xs text-slate-500">
                        Level {grade.level}
                      </p>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={(e) => {
                        e.stopPropagation();
                        setContextGradeId(grade.id);
                        setShowAddSubject(true);
                      }}
                    >
                      <Plus className="w-4 h-4 mr-1" />
                      Subject
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-red-500 hover:text-red-700 hover:bg-red-50"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteGrade(grade.id);
                      }}
                    >
                      <Trash2 className="w-4 h-4" />
                    </Button>
                  </div>
                </div>

                {/* Subjects */}
                {expandedGrades.has(grade.id) && (
                  <div className="border-t border-slate-100">
                    {!grade.subjects ? (
                      <div className="px-8 py-4">
                        <Loader2 className="w-5 h-5 animate-spin text-slate-400" />
                      </div>
                    ) : grade.subjects.length === 0 ? (
                      <div className="px-8 py-4 text-sm text-slate-500">
                        No subjects. Click &quot;+ Subject&quot; to add one.
                      </div>
                    ) : (
                      grade.subjects.map((subject) => (
                        <div key={subject.id} className="border-t border-slate-50">
                          {/* Subject */}
                          <div
                            className="flex items-center justify-between px-4 py-2.5 pl-12 cursor-pointer hover:bg-slate-50 transition-colors"
                            onClick={() => toggleSubject(subject.id)}
                          >
                            <div className="flex items-center gap-3">
                              {expandedSubjects.has(subject.id) ? (
                                <ChevronDown className="w-4 h-4 text-slate-400" />
                              ) : (
                                <ChevronRight className="w-4 h-4 text-slate-400" />
                              )}
                              <div className="w-7 h-7 rounded bg-purple-100 flex items-center justify-center">
                                <Layers className="w-3.5 h-3.5 text-purple-700" />
                              </div>
                              <div>
                                <p className="text-sm font-medium text-slate-800">
                                  {subject.name}
                                  <span className="text-xs text-slate-400 ml-2">
                                    ({subject.code})
                                  </span>
                                </p>
                                {subject.teacher_name && (
                                  <p className="text-xs text-slate-500">
                                    Teacher: {subject.teacher_name}
                                  </p>
                                )}
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {subject.total_topics !== undefined && (
                                <div className="flex items-center gap-2 mr-2">
                                  <Progress
                                    value={
                                      subject.total_topics > 0
                                        ? ((subject.completed_topics || 0) /
                                            subject.total_topics) *
                                          100
                                        : 0
                                    }
                                    className="w-16 h-2"
                                  />
                                  <span className="text-xs text-slate-500">
                                    {subject.completed_topics || 0}/
                                    {subject.total_topics}
                                  </span>
                                </div>
                              )}
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setContextSubjectId(subject.id);
                                  setShowAssignTeacher(true);
                                }}
                              >
                                <UserPlus className="w-3.5 h-3.5 mr-1" />
                                Teacher
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                className="text-xs"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setContextSubjectId(subject.id);
                                  setShowAddChapter(true);
                                }}
                              >
                                <Plus className="w-3.5 h-3.5 mr-1" />
                                Chapter
                              </Button>
                              <Button
                                variant="ghost"
                                size="icon"
                                className="text-red-500 hover:text-red-700 hover:bg-red-50 h-7 w-7"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleDeleteSubject(subject.id, grade.id);
                                }}
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </Button>
                            </div>
                          </div>

                          {/* Chapters */}
                          {expandedSubjects.has(subject.id) && (
                            <div>
                              {!subject.chapters ? (
                                <div className="px-16 py-3">
                                  <Loader2 className="w-4 h-4 animate-spin text-slate-400" />
                                </div>
                              ) : subject.chapters.length === 0 ? (
                                <div className="px-16 py-3 text-xs text-slate-500">
                                  No chapters yet.
                                </div>
                              ) : (
                                subject.chapters.map((chapter) => (
                                  <div
                                    key={chapter.id}
                                    className="border-t border-slate-50"
                                  >
                                    {/* Chapter */}
                                    <div
                                      className="flex items-center justify-between px-4 py-2 pl-20 cursor-pointer hover:bg-slate-50 transition-colors"
                                      onClick={() =>
                                        toggleChapter(chapter.id)
                                      }
                                    >
                                      <div className="flex items-center gap-2">
                                        {expandedChapters.has(chapter.id) ? (
                                          <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                                        ) : (
                                          <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                                        )}
                                        <div className="w-6 h-6 rounded bg-amber-100 flex items-center justify-center">
                                          <FileText className="w-3 h-3 text-amber-700" />
                                        </div>
                                        <span className="text-sm text-slate-700">
                                          Ch. {chapter.order_index}:{" "}
                                          {chapter.name}
                                        </span>
                                      </div>
                                      <div className="flex items-center gap-1">
                                        <Button
                                          variant="ghost"
                                          size="sm"
                                          className="text-xs h-7"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            setContextChapterId(chapter.id);
                                            setShowAddTopic(true);
                                          }}
                                        >
                                          <Plus className="w-3 h-3 mr-1" />
                                          Topic
                                        </Button>
                                        <Button
                                          variant="ghost"
                                          size="icon"
                                          className="text-red-500 hover:text-red-700 hover:bg-red-50 h-6 w-6"
                                          onClick={(e) => {
                                            e.stopPropagation();
                                            handleDeleteChapter(
                                              chapter.id,
                                              subject.id
                                            );
                                          }}
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </Button>
                                      </div>
                                    </div>

                                    {/* Topics */}
                                    {expandedChapters.has(chapter.id) && (
                                      <div>
                                        {!chapter.topics ? (
                                          <div className="px-24 py-2">
                                            <Loader2 className="w-3.5 h-3.5 animate-spin text-slate-400" />
                                          </div>
                                        ) : chapter.topics.length === 0 ? (
                                          <div className="px-24 py-2 text-xs text-slate-400">
                                            No topics yet.
                                          </div>
                                        ) : (
                                          chapter.topics.map((topic) => (
                                            <div
                                              key={topic.id}
                                              className="flex items-center justify-between px-4 py-1.5 pl-28 hover:bg-slate-50 border-t border-slate-50"
                                            >
                                              <div className="flex items-center gap-2">
                                                <div className="w-1.5 h-1.5 rounded-full bg-slate-400" />
                                                <span className="text-xs text-slate-700">
                                                  {topic.name}
                                                </span>
                                                {topic.status &&
                                                  getStatusBadge(topic.status)}
                                              </div>
                                              <div className="flex items-center gap-2">
                                                {topic.expected_week > 0 && (
                                                  <span className="text-xs text-slate-400 flex items-center gap-1">
                                                    <Hash className="w-3 h-3" />
                                                    Wk {topic.expected_week}
                                                  </span>
                                                )}
                                                {topic.estimated_hours > 0 && (
                                                  <span className="text-xs text-slate-400 flex items-center gap-1">
                                                    <Clock className="w-3 h-3" />
                                                    {topic.estimated_hours}h
                                                  </span>
                                                )}
                                                {getPriorityBadge(
                                                  topic.priority
                                                )}
                                                <Button
                                                  variant="ghost"
                                                  size="icon"
                                                  className="text-red-500 hover:text-red-700 hover:bg-red-50 h-5 w-5"
                                                  onClick={() =>
                                                    handleDeleteTopic(
                                                      topic.id,
                                                      chapter.id
                                                    )
                                                  }
                                                >
                                                  <Trash2 className="w-3 h-3" />
                                                </Button>
                                              </div>
                                            </div>
                                          ))
                                        )}
                                      </div>
                                    )}
                                  </div>
                                ))
                              )}
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* Add Academic Year Dialog */}
      <Dialog open={showAddYear} onOpenChange={setShowAddYear}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Academic Year</DialogTitle>
            <DialogDescription>
              Create a new academic year for the curriculum.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Name *</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., 2025-2026"
              />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium">Start Date *</label>
                <input
                  type="date"
                  value={formStartDate}
                  onChange={(e) => setFormStartDate(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-sm font-medium">End Date *</label>
                <input
                  type="date"
                  value={formEndDate}
                  onChange={(e) => setFormEndDate(e.target.value)}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddYear(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddYear} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Year
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Grade Dialog */}
      <Dialog open={showAddGrade} onOpenChange={setShowAddGrade}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Grade</DialogTitle>
            <DialogDescription>
              Add a grade level to the selected academic year.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Grade Name *</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Grade 10"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Level *</label>
              <Input
                type="number"
                value={formLevel}
                onChange={(e) => setFormLevel(e.target.value)}
                placeholder="e.g., 10"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddGrade(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddGrade} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Grade
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Subject Dialog */}
      <Dialog open={showAddSubject} onOpenChange={setShowAddSubject}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Subject</DialogTitle>
            <DialogDescription>
              Add a new subject to this grade.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Subject Name *</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Mathematics"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Subject Code *</label>
              <Input
                value={formCode}
                onChange={(e) => setFormCode(e.target.value)}
                placeholder="e.g., MATH101"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddSubject(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddSubject} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Subject
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Chapter Dialog */}
      <Dialog open={showAddChapter} onOpenChange={setShowAddChapter}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Chapter</DialogTitle>
            <DialogDescription>
              Add a new chapter to this subject.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Chapter Name *</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Algebra Fundamentals"
              />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddChapter(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddChapter} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Chapter
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Add Topic Dialog */}
      <Dialog open={showAddTopic} onOpenChange={setShowAddTopic}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Add Topic</DialogTitle>
            <DialogDescription>
              Add a new topic to this chapter.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Topic Name *</label>
              <Input
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="e.g., Linear Equations"
              />
            </div>
            <div>
              <label className="text-sm font-medium">Description</label>
              <Textarea
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                placeholder="Brief description of the topic..."
                rows={2}
              />
            </div>
            <div className="grid grid-cols-3 gap-4">
              <div>
                <label className="text-sm font-medium">Expected Week</label>
                <Input
                  type="number"
                  value={formExpectedWeek}
                  onChange={(e) => setFormExpectedWeek(e.target.value)}
                  placeholder="e.g., 3"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Est. Hours</label>
                <Input
                  type="number"
                  step="0.5"
                  value={formEstimatedHours}
                  onChange={(e) => setFormEstimatedHours(e.target.value)}
                  placeholder="e.g., 2"
                />
              </div>
              <div>
                <label className="text-sm font-medium">Priority</label>
                <Select value={formPriority} onValueChange={setFormPriority}>
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="high">High</SelectItem>
                    <SelectItem value="medium">Medium</SelectItem>
                    <SelectItem value="low">Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAddTopic(false)}>
              Cancel
            </Button>
            <Button onClick={handleAddTopic} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Create Topic
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Assign Teacher Dialog */}
      <Dialog open={showAssignTeacher} onOpenChange={setShowAssignTeacher}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Assign Teacher</DialogTitle>
            <DialogDescription>
              Assign a teacher to this subject.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <label className="text-sm font-medium">Teacher ID *</label>
              <Input
                value={formTeacherId}
                onChange={(e) => setFormTeacherId(e.target.value)}
                placeholder="Enter teacher ID"
              />
              <p className="text-xs text-slate-500 mt-1">
                Enter the staff/teacher ID to assign to this subject.
              </p>
            </div>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setShowAssignTeacher(false)}
            >
              Cancel
            </Button>
            <Button onClick={handleAssignTeacher} disabled={saving}>
              {saving && <Loader2 className="w-4 h-4 mr-2 animate-spin" />}
              Assign Teacher
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
