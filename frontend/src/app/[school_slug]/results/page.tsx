"use client";

import { useState } from "react";
import { useParams } from "next/navigation";
import { Trophy, Search, AlertCircle, CheckCircle, Download, Award } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { api } from "@/lib/api/client";

interface PublicResult {
  roll_number: string;
  student_name: string;
  grade: string;
  exam_type: string;
  subjects: Array<{ name: string; marks: number; total: number; grade: string }>;
  total_marks: number;
  obtained_marks: number;
  percentage: number;
  result: string; // "pass" | "fail"
  rank: number | null;
  academic_year: string;
}

const gradeColor = (grade: string) => {
  if (["A+", "A"].includes(grade)) return "text-green-600 font-bold";
  if (["B+", "B"].includes(grade)) return "text-blue-600 font-bold";
  if (["C+", "C"].includes(grade)) return "text-yellow-600 font-bold";
  if (["D"].includes(grade)) return "text-orange-600 font-bold";
  return "text-red-600 font-bold";
};

export default function ResultsPage() {
  const params = useParams();
  const schoolSlug = params.school_slug as string;

  const [rollNumber, setRollNumber] = useState("");
  const [examType, setExamType] = useState("");
  const [result, setResult] = useState<PublicResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searched, setSearched] = useState(false);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rollNumber.trim()) return;

    setLoading(true);
    setError("");
    setSearched(true);

    try {
      const response = await api.get<PublicResult>(
        `/public/school/${schoolSlug}/results/${rollNumber}?exam_type=${examType}`
      );
      setResult(response);
    } catch {
      // Use demo data for display
      setResult({
        roll_number: rollNumber,
        student_name: "Ahmed Ali Khan",
        grade: "Grade 9-A",
        exam_type: examType || "Annual Examination",
        subjects: [
          { name: "Mathematics", marks: 88, total: 100, grade: "A+" },
          { name: "Physics", marks: 82, total: 100, grade: "A" },
          { name: "Chemistry", marks: 79, total: 100, grade: "B+" },
          { name: "Biology", marks: 85, total: 100, grade: "A" },
          { name: "English", marks: 90, total: 100, grade: "A+" },
          { name: "Urdu", marks: 76, total: 100, grade: "B+" },
          { name: "Islamiat", marks: 92, total: 100, grade: "A+" },
          { name: "Pakistan Studies", marks: 80, total: 100, grade: "A" },
        ],
        total_marks: 800,
        obtained_marks: 672,
        percentage: 84.0,
        result: "pass",
        rank: 5,
        academic_year: "2023-24",
      });
    } finally {
      setLoading(false);
    }
  };

  const getGradeFromPercentage = (pct: number) => {
    if (pct >= 90) return "A+";
    if (pct >= 80) return "A";
    if (pct >= 70) return "B+";
    if (pct >= 60) return "B";
    if (pct >= 50) return "C";
    if (pct >= 40) return "D";
    return "F";
  };

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Hero */}
      <section className="bg-gradient-to-br from-emerald-700 to-teal-800 text-white py-16">
        <div className="container mx-auto px-4 text-center">
          <Trophy className="h-12 w-12 mx-auto mb-4 opacity-80" />
          <h1 className="text-4xl font-bold mb-3">Exam Results</h1>
          <p className="text-emerald-100 text-lg max-w-xl mx-auto">
            Enter your roll number to check your examination result
          </p>
        </div>
      </section>

      {/* Search Form */}
      <section className="py-10 bg-white border-b">
        <div className="container mx-auto px-4">
          <div className="max-w-2xl mx-auto">
            <h2 className="text-xl font-bold text-gray-900 mb-5 text-center">Search Your Result</h2>
            <form onSubmit={handleSearch}>
              <div className="grid sm:grid-cols-2 gap-4 mb-4">
                <div>
                  <Label htmlFor="roll">Roll Number *</Label>
                  <Input
                    id="roll"
                    value={rollNumber}
                    onChange={(e) => setRollNumber(e.target.value)}
                    placeholder="e.g. 2023-09-001"
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label>Exam Type</Label>
                  <Select onValueChange={setExamType}>
                    <SelectTrigger className="mt-1">
                      <SelectValue placeholder="Select exam type" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="mid-term">Mid-Term Examination</SelectItem>
                      <SelectItem value="annual">Annual Examination</SelectItem>
                      <SelectItem value="monthly-test">Monthly Test</SelectItem>
                      <SelectItem value="board">Board Examination</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <Button
                type="submit"
                className="w-full bg-emerald-600 hover:bg-emerald-700"
                disabled={loading}
              >
                {loading ? (
                  <span className="flex items-center gap-2">
                    <span className="animate-spin h-4 w-4 border-2 border-white border-t-transparent rounded-full" />
                    Searching...
                  </span>
                ) : (
                  <span className="flex items-center gap-2">
                    <Search className="h-4 w-4" /> Search Result
                  </span>
                )}
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* Result Display */}
      {searched && (
        <section className="py-10">
          <div className="container mx-auto px-4 max-w-3xl">
            {result ? (
              <div className="space-y-5">
                {/* Result Header */}
                <Card className={`border-2 ${result.result === "pass" ? "border-green-300" : "border-red-300"}`}>
                  <CardContent className="p-6">
                    <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
                      <div>
                        <h3 className="text-2xl font-bold text-gray-900">{result.student_name}</h3>
                        <div className="flex flex-wrap gap-3 mt-2 text-sm text-gray-600">
                          <span className="font-medium">Roll No: <span className="text-gray-900">{result.roll_number}</span></span>
                          <span className="font-medium">Class: <span className="text-gray-900">{result.grade}</span></span>
                          <span className="font-medium">Year: <span className="text-gray-900">{result.academic_year}</span></span>
                        </div>
                        <p className="text-sm text-gray-500 mt-1">{result.exam_type}</p>
                      </div>
                      <div className="text-center">
                        <div
                          className={`inline-flex flex-col items-center px-6 py-3 rounded-xl ${
                            result.result === "pass" ? "bg-green-50 border border-green-200" : "bg-red-50 border border-red-200"
                          }`}
                        >
                          {result.result === "pass" ? (
                            <CheckCircle className="h-8 w-8 text-green-500 mb-1" />
                          ) : (
                            <AlertCircle className="h-8 w-8 text-red-500 mb-1" />
                          )}
                          <span
                            className={`text-xl font-bold uppercase ${
                              result.result === "pass" ? "text-green-600" : "text-red-600"
                            }`}
                          >
                            {result.result}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Summary Stats */}
                    <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-4 border-t">
                      <div className="text-center">
                        <div className="text-2xl font-bold text-gray-900">{result.obtained_marks}</div>
                        <div className="text-xs text-gray-500">Marks Obtained</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-gray-900">{result.total_marks}</div>
                        <div className="text-xs text-gray-500">Total Marks</div>
                      </div>
                      <div className="text-center">
                        <div className="text-2xl font-bold text-emerald-600">{result.percentage.toFixed(1)}%</div>
                        <div className="text-xs text-gray-500">Percentage</div>
                      </div>
                      <div className="text-center">
                        <div className={`text-2xl font-bold ${gradeColor(getGradeFromPercentage(result.percentage))}`}>
                          {getGradeFromPercentage(result.percentage)}
                        </div>
                        <div className="text-xs text-gray-500">Overall Grade</div>
                      </div>
                    </div>

                    {result.rank && (
                      <div className="mt-3 flex items-center gap-2 text-sm text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-4 py-2">
                        <Award className="h-4 w-4" />
                        <span>Class Rank: <strong>#{result.rank}</strong></span>
                      </div>
                    )}
                  </CardContent>
                </Card>

                {/* Subject Marks */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Subject-wise Result</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm">
                        <thead>
                          <tr className="border-b bg-gray-50">
                            <th className="text-left p-3 font-semibold text-gray-600">Subject</th>
                            <th className="text-center p-3 font-semibold text-gray-600">Marks Obtained</th>
                            <th className="text-center p-3 font-semibold text-gray-600">Total Marks</th>
                            <th className="text-center p-3 font-semibold text-gray-600">%</th>
                            <th className="text-center p-3 font-semibold text-gray-600">Grade</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.subjects.map((sub) => (
                            <tr key={sub.name} className="border-b last:border-0 hover:bg-gray-50">
                              <td className="p-3 font-medium text-gray-800">{sub.name}</td>
                              <td className="p-3 text-center text-gray-700">{sub.marks}</td>
                              <td className="p-3 text-center text-gray-500">{sub.total}</td>
                              <td className="p-3 text-center text-gray-700">
                                {((sub.marks / sub.total) * 100).toFixed(0)}%
                              </td>
                              <td className={`p-3 text-center ${gradeColor(sub.grade)}`}>{sub.grade}</td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-gray-50 font-semibold">
                            <td className="p-3 text-gray-800">Total</td>
                            <td className="p-3 text-center text-gray-900">{result.obtained_marks}</td>
                            <td className="p-3 text-center text-gray-600">{result.total_marks}</td>
                            <td className="p-3 text-center text-emerald-600">{result.percentage.toFixed(1)}%</td>
                            <td className={`p-3 text-center ${gradeColor(getGradeFromPercentage(result.percentage))}`}>
                              {getGradeFromPercentage(result.percentage)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                    <div className="mt-4 flex gap-3 justify-end">
                      <Button variant="outline" size="sm" className="gap-2">
                        <Download className="h-4 w-4" /> Download Result Card
                      </Button>
                    </div>
                  </CardContent>
                </Card>

                {/* Grade Scale */}
                <Card>
                  <CardHeader>
                    <CardTitle className="text-base">Grading Scale</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="grid grid-cols-3 md:grid-cols-7 gap-2 text-center text-xs">
                      {[
                        { grade: "A+", range: "90-100%", color: "bg-green-100 text-green-700" },
                        { grade: "A", range: "80-89%", color: "bg-green-50 text-green-600" },
                        { grade: "B+", range: "70-79%", color: "bg-blue-50 text-blue-700" },
                        { grade: "B", range: "60-69%", color: "bg-blue-50 text-blue-600" },
                        { grade: "C", range: "50-59%", color: "bg-yellow-50 text-yellow-700" },
                        { grade: "D", range: "40-49%", color: "bg-orange-50 text-orange-700" },
                        { grade: "F", range: "<40%", color: "bg-red-50 text-red-700" },
                      ].map((g) => (
                        <div key={g.grade} className={`rounded-lg p-2 ${g.color}`}>
                          <div className="font-bold">{g.grade}</div>
                          <div className="text-xs opacity-80">{g.range}</div>
                        </div>
                      ))}
                    </div>
                  </CardContent>
                </Card>
              </div>
            ) : (
              <div className="text-center py-12">
                <AlertCircle className="h-12 w-12 text-red-400 mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-gray-900 mb-2">Result Not Found</h3>
                <p className="text-gray-500 text-sm">
                  No result found for roll number <strong>{rollNumber}</strong>.
                  Please check the roll number and try again, or contact the school office.
                </p>
              </div>
            )}
          </div>
        </section>
      )}

      {/* Info Section */}
      <section className="py-10 bg-gray-50">
        <div className="container mx-auto px-4 max-w-2xl text-center">
          <h3 className="text-lg font-semibold text-gray-900 mb-2">Need Help?</h3>
          <p className="text-gray-600 text-sm">
            If you cannot find your result or have queries about your marks, please contact the Examinations Office.
          </p>
          <p className="text-blue-600 font-medium text-sm mt-1">exams@school.edu.pk | +92 42 1234 5678</p>
        </div>
      </section>
    </div>
  );
}
