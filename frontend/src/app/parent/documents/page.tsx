"use client";

import { useState, useEffect } from "react";
import { api, endpoints } from "@/lib/api/client";
import { useParentAuth } from "@/stores/parent-auth";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  FileText,
  Loader2,
  AlertCircle,
  Download,
  File,
  FileCheck,
  FileBadge,
  FileHeart,
} from "lucide-react";

interface Document {
  id: string;
  name: string;
  document_type: string;
  upload_date: string;
  file_size: number;
  download_url?: string;
}

const DOCUMENT_TYPE_LABELS: Record<string, string> = {
  report_card: "Report Card",
  transcript: "Transcript",
  certificate: "Certificate",
  medical: "Medical",
  permission_slip: "Permission Slip",
  other: "Other",
};

export default function ParentDocumentsPage() {
  const { user, selectedChildId, selectChild } = useParentAuth();
  const [loading, setLoading] = useState(true);
  const [documents, setDocuments] = useState<Document[]>([]);
  const [currentChild, setCurrentChild] = useState(selectedChildId || "");
  const [filterType, setFilterType] = useState("all");

  useEffect(() => {
    if (currentChild) {
      fetchDocuments(currentChild);
    } else if (user?.children?.[0]?.id) {
      setCurrentChild(user.children[0].id);
    }
  }, [currentChild, user]);

  const fetchDocuments = async (childId: string) => {
    try {
      setLoading(true);
      const data = await api.get<Document[]>(
        endpoints.parent.childDocuments(childId)
      );
      setDocuments(Array.isArray(data) ? data : []);
    } catch {
      setDocuments([]);
    } finally {
      setLoading(false);
    }
  };

  const handleChildChange = (childId: string) => {
    setCurrentChild(childId);
    selectChild(childId);
  };

  const handleDownload = async (docId: string) => {
    try {
      const url = endpoints.parent.documentDownload(docId);
      const API_BASE =
        process.env.NEXT_PUBLIC_API_URL || "http://localhost:8080/api/v1";
      window.open(`${API_BASE}${url}`, "_blank");
    } catch {
      // Silently fail
    }
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const getDocTypeIcon = (type: string) => {
    switch (type) {
      case "report_card":
        return <FileCheck className="w-4 h-4 text-green-500" />;
      case "transcript":
        return <FileText className="w-4 h-4 text-blue-500" />;
      case "certificate":
        return <FileBadge className="w-4 h-4 text-yellow-500" />;
      case "medical":
        return <FileHeart className="w-4 h-4 text-red-500" />;
      default:
        return <File className="w-4 h-4 text-slate-500" />;
    }
  };

  const getDocTypeBadge = (type: string) => {
    const label = DOCUMENT_TYPE_LABELS[type] || type;
    switch (type) {
      case "report_card":
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            {label}
          </Badge>
        );
      case "transcript":
        return (
          <Badge className="bg-blue-100 text-blue-800 border-blue-200">
            {label}
          </Badge>
        );
      case "certificate":
        return (
          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
            {label}
          </Badge>
        );
      case "medical":
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            {label}
          </Badge>
        );
      case "permission_slip":
        return (
          <Badge className="bg-purple-100 text-purple-800 border-purple-200">
            {label}
          </Badge>
        );
      default:
        return <Badge variant="secondary">{label}</Badge>;
    }
  };

  const filteredDocuments =
    filterType === "all"
      ? documents
      : documents.filter((doc) => doc.document_type === filterType);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <Loader2 className="w-8 h-8 animate-spin text-teal-600" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Documents</h1>
          <p className="text-slate-500">
            Access and download your child&apos;s documents
          </p>
        </div>
        <div className="flex gap-2">
          {user && user.children.length > 1 && (
            <Select value={currentChild} onValueChange={handleChildChange}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="Select child" />
              </SelectTrigger>
              <SelectContent>
                {user.children.map((child) => (
                  <SelectItem key={child.id} value={child.id}>
                    {child.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
          <Select value={filterType} onValueChange={setFilterType}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="Filter type" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All Types</SelectItem>
              <SelectItem value="report_card">Report Cards</SelectItem>
              <SelectItem value="transcript">Transcripts</SelectItem>
              <SelectItem value="certificate">Certificates</SelectItem>
              <SelectItem value="medical">Medical</SelectItem>
              <SelectItem value="permission_slip">Permission Slips</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      {filteredDocuments.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <FileText className="w-12 h-12 text-slate-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-slate-900">
              No Documents Found
            </h3>
            <p className="text-slate-500 mt-1">
              {filterType !== "all"
                ? "No documents match the selected filter."
                : "Documents will appear here once uploaded by the school."}
            </p>
          </CardContent>
        </Card>
      ) : (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <FileText className="w-5 h-5 text-teal-600" />
              Documents ({filteredDocuments.length})
            </CardTitle>
          </CardHeader>
          <CardContent>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Document</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Upload Date</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead className="text-right">Action</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredDocuments.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        {getDocTypeIcon(doc.document_type)}
                        <span className="font-medium">{doc.name}</span>
                      </div>
                    </TableCell>
                    <TableCell>
                      {getDocTypeBadge(doc.document_type)}
                    </TableCell>
                    <TableCell>
                      {new Date(doc.upload_date).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </TableCell>
                    <TableCell className="text-sm text-slate-500">
                      {formatFileSize(doc.file_size)}
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleDownload(doc.id)}
                      >
                        <Download className="w-4 h-4 mr-1" />
                        Download
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
