import React, { useState, useEffect } from 'react';
import { 
  FileSpreadsheet, 
  FileText, 
  Download, 
  Calendar,
  Users,
  BookOpen,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { useDatabase } from '../hooks/useDatabase';
import * as XLSX from 'xlsx';
import jsPDF from 'jspdf';
import 'jspdf-autotable';
import { format } from 'date-fns';

export default function ExportPanel() {
  const { all } = useDatabase();
  const [exportType, setExportType] = useState<'attendance' | 'grades'>('attendance');
  const [fileFormat, setFileFormat] = useState<'excel' | 'pdf'>('excel');
  const [classes, setClasses] = useState<{ id: string; name: string }[]>([]);
  const [subjects, setSubjects] = useState<{ id: string; name: string }[]>([]);
  const [selectedClass, setSelectedClass] = useState('');
  const [selectedSubject, setSelectedSubject] = useState('');
  const [dateRange, setDateRange] = useState({
    start: format(new Date(), 'yyyy-MM-01'),
    end: format(new Date(), 'yyyy-MM-dd'),
  });
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<{ success: boolean; message: string } | null>(null);

  useEffect(() => {
    loadClasses();
    loadSubjects();
  }, []);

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
      const result = await all('SELECT id, name FROM subjects ORDER BY name');
      setSubjects(result || []);
    } catch (error) {
      console.error('Failed to load subjects:', error);
    }
  };

  const fetchAttendanceData = async () => {
    const query = `
      SELECT 
        s.student_id,
        s.first_name,
        s.last_name,
        c.name as class_name,
        a.date,
        a.status,
        a.check_in_time,
        a.method
      FROM attendance a
      JOIN students s ON a.student_id = s.id
      JOIN classes c ON a.class_id = c.id
      WHERE a.date BETWEEN ? AND ?
      ${selectedClass ? 'AND a.class_id = ?' : ''}
      ORDER BY a.date DESC, s.last_name, s.first_name
    `;

    const params = [dateRange.start, dateRange.end];
    if (selectedClass) params.push(selectedClass);

    return await all(query, params);
  };

  const fetchGradesData = async () => {
    const query = `
      SELECT 
        s.student_id,
        s.first_name,
        s.last_name,
        c.name as class_name,
        sub.name as subject_name,
        sub.code as subject_code,
        g.assessment_type,
        g.score,
        g.max_score,
        g.grade_letter,
        g.comments,
        g.date_recorded
      FROM grades g
      JOIN students s ON g.student_id = s.id
      JOIN classes c ON s.class_id = c.id
      JOIN subjects sub ON g.subject_id = sub.id
      WHERE date(g.date_recorded) BETWEEN ? AND ?
      ${selectedClass ? 'AND s.class_id = ?' : ''}
      ${selectedSubject ? 'AND g.subject_id = ?' : ''}
      ORDER BY g.date_recorded DESC, s.last_name, s.first_name
    `;

    const params = [dateRange.start, dateRange.end];
    if (selectedClass) params.push(selectedClass);
    if (selectedSubject) params.push(selectedSubject);

    return await all(query, params);
  };

  const exportToExcel = async (data: any[], filename: string) => {
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Data');
    
    const buffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    
    const result = await window.electronAPI?.fileSystem.saveFile(
      new Uint8Array(await blob.arrayBuffer()),
      `${filename}.xlsx`
    );

    return result;
  };

  const exportToPDF = async (data: any[], filename: string, title: string) => {
    const doc = new jsPDF();
    
    // Title
    doc.setFontSize(18);
    doc.text(title, 14, 20);
    
    // Date range
    doc.setFontSize(11);
    doc.text(`Period: ${dateRange.start} to ${dateRange.end}`, 14, 30);
    
    // Table
    if (data.length > 0) {
      const headers = Object.keys(data[0]).map(key => 
        key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase())
      );
      
      const rows = data.map(row => Object.values(row).map(val => String(val || '')));
      
      (doc as any).autoTable({
        head: [headers],
        body: rows,
        startY: 40,
        styles: { fontSize: 9 },
        headStyles: { fillColor: [37, 99, 235] },
      });
    } else {
      doc.text('No data available for the selected criteria.', 14, 40);
    }
    
    const buffer = doc.output('arraybuffer');
    
    const result = await window.electronAPI?.fileSystem.saveFile(
      new Uint8Array(buffer),
      `${filename}.pdf`
    );

    return result;
  };

  const handleExport = async () => {
    setExporting(true);
    setExportResult(null);

    try {
      let data;
      let filename;
      let title;

      if (exportType === 'attendance') {
        data = await fetchAttendanceData();
        filename = `attendance_${dateRange.start}_${dateRange.end}`;
        title = 'Attendance Report';
      } else {
        data = await fetchGradesData();
        filename = `grades_${dateRange.start}_${dateRange.end}`;
        title = 'Grades Report';
      }

      if (data.length === 0) {
        setExportResult({ success: false, message: 'No data found for the selected criteria.' });
        return;
      }

      let result;
      if (fileFormat === 'excel') {
        result = await exportToExcel(data, filename);
      } else {
        result = await exportToPDF(data, filename, title);
      }

      if (result?.success) {
        setExportResult({ success: true, message: `Exported successfully to ${result.path}` });
      } else {
        setExportResult({ success: false, message: 'Export cancelled.' });
      }
    } catch (error: any) {
      setExportResult({ success: false, message: `Export failed: ${error.message}` });
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="export-panel">
      <div className="panel-header">
        <h2>Export Data</h2>
        <p>Export attendance and grades data to Excel or PDF format.</p>
      </div>

      {exportResult && (
        <div className={`export-result ${exportResult.success ? 'success' : 'error'}`}>
          {exportResult.success ? <CheckCircle2 size={20} /> : <AlertCircle size={20} />}
          <span>{exportResult.message}</span>
        </div>
      )}

      <div className="export-form">
        {/* Export Type */}
        <div className="form-section">
          <label>What do you want to export?</label>
          <div className="option-group">
            <button
              className={`option-btn ${exportType === 'attendance' ? 'active' : ''}`}
              onClick={() => setExportType('attendance')}
            >
              <Users size={24} />
              <span>Attendance</span>
            </button>
            <button
              className={`option-btn ${exportType === 'grades' ? 'active' : ''}`}
              onClick={() => setExportType('grades')}
            >
              <BookOpen size={24} />
              <span>Grades</span>
            </button>
          </div>
        </div>

        {/* File Format */}
        <div className="form-section">
          <label>Export Format</label>
          <div className="option-group">
            <button
              className={`option-btn ${fileFormat === 'excel' ? 'active' : ''}`}
              onClick={() => setFileFormat('excel')}
            >
              <FileSpreadsheet size={24} />
              <span>Excel (.xlsx)</span>
            </button>
            <button
              className={`option-btn ${fileFormat === 'pdf' ? 'active' : ''}`}
              onClick={() => setFileFormat('pdf')}
            >
              <FileText size={24} />
              <span>PDF (.pdf)</span>
            </button>
          </div>
        </div>

        {/* Filters */}
        <div className="form-section filters">
          <label>Filters</label>
          
          <div className="filter-row">
            <div className="filter-group">
              <label>Date Range</label>
              <div className="date-inputs">
                <input
                  type="date"
                  value={dateRange.start}
                  onChange={(e) => setDateRange({ ...dateRange, start: e.target.value })}
                />
                <span>to</span>
                <input
                  type="date"
                  value={dateRange.end}
                  onChange={(e) => setDateRange({ ...dateRange, end: e.target.value })}
                />
              </div>
            </div>
          </div>

          <div className="filter-row">
            <div className="filter-group">
              <label>Class (Optional)</label>
              <select value={selectedClass} onChange={(e) => setSelectedClass(e.target.value)}>
                <option value="">All Classes</option>
                {classes.map(cls => (
                  <option key={cls.id} value={cls.id}>{cls.name}</option>
                ))}
              </select>
            </div>

            {exportType === 'grades' && (
              <div className="filter-group">
                <label>Subject (Optional)</label>
                <select value={selectedSubject} onChange={(e) => setSelectedSubject(e.target.value)}>
                  <option value="">All Subjects</option>
                  {subjects.map(subj => (
                    <option key={subj.id} value={subj.id}>{subj.name}</option>
                  ))}
                </select>
              </div>
            )}
          </div>
        </div>

        {/* Export Button */}
        <button
          className="export-btn"
          onClick={handleExport}
          disabled={exporting}
        >
          {exporting ? (
            <>
              <span className="spinner" />
              Exporting...
            </>
          ) : (
            <>
              <Download size={20} />
              Export {exportType === 'attendance' ? 'Attendance' : 'Grades'}
            </>
          )}
        </button>
      </div>

      <div className="export-help">
        <h4>Export Tips</h4>
        <ul>
          <li><strong>Excel:</strong> Best for further analysis or importing into other systems</li>
          <li><strong>PDF:</strong> Best for sharing reports or printing</li>
          <li>Exports include all records that match your selected filters</li>
          <li>Large exports may take a few moments to generate</li>
        </ul>
      </div>
    </div>
  );
}
