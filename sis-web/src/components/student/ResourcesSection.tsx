import { useState, useMemo } from 'react';
import {
  Box,
  Typography,
  Card,
  CardContent,
  CardMedia,
  Grid,
  Paper,
  Chip,
  Button,
  IconButton,
  Tabs,
  Tab,
  TextField,
  Skeleton,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  DialogActions,
  List,
  ListItem,
  ListItemText,
  ListItemIcon,
  ListItemButton,
  Divider,
  useTheme,
  useMediaQuery,
  InputAdornment,
  MenuItem,
} from '@mui/material';
import {
  PlayCircle,
  Description,
  Link as LinkIcon,
  Bookmark,
  BookmarkBorder,
  Search,
  Download,
  OpenInNew,
  VideoLibrary,
  Folder,
  School,
  FilterList,
  Close,
} from '@mui/icons-material';
import {
  useLectureVideos,
  useStudyMaterials,
  useExternalResources,
  type LectureVideo,
  type StudyMaterial,
  type ExternalResource,
} from '../../hooks/useStudentData';

// Format duration
const formatDuration = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
};

// Format file size
const formatFileSize = (bytes: number): string => {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
};

// Video Card Component
const VideoCard = ({
  video,
  isBookmarked,
  onToggleBookmark,
  onClick,
}: {
  video: LectureVideo;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
  onClick: () => void;
}) => {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  return (
    <Card
      sx={{
        cursor: 'pointer',
        '&:hover': { boxShadow: 4 },
        transition: 'box-shadow 0.2s',
      }}
      onClick={onClick}
    >
      <Box sx={{ position: 'relative' }}>
        <CardMedia
          component="img"
          height={isMobile ? 140 : 160}
          image={video.thumbnailUrl || '/api/placeholder/320/180'}
          alt={video.title}
          sx={{ bgcolor: 'grey.200' }}
        />
        <Box
          sx={{
            position: 'absolute',
            bottom: 8,
            right: 8,
            bgcolor: 'rgba(0,0,0,0.8)',
            color: 'white',
            px: 1,
            py: 0.5,
            borderRadius: 1,
            fontSize: '0.75rem',
          }}
        >
          {formatDuration(video.duration)}
        </Box>
        <Box
          sx={{
            position: 'absolute',
            top: '50%',
            left: '50%',
            transform: 'translate(-50%, -50%)',
            color: 'white',
            opacity: 0.9,
          }}
        >
          <PlayCircle sx={{ fontSize: 48 }} />
        </Box>
      </Box>
      <CardContent sx={{ p: 1.5 }}>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
          <Typography variant="subtitle2" fontWeight="bold" noWrap sx={{ flex: 1 }}>
            {video.title}
          </Typography>
          <IconButton
            size="small"
            onClick={(e) => {
              e.stopPropagation();
              onToggleBookmark();
            }}
          >
            {isBookmarked ? <Bookmark color="primary" /> : <BookmarkBorder />}
          </IconButton>
        </Box>
        <Typography variant="caption" color="text.secondary" display="block" noWrap>
          {video.subject} • {video.teacher}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {video.views.toLocaleString()} views • {new Date(video.uploadedAt).toLocaleDateString()}
        </Typography>
      </CardContent>
    </Card>
  );
};

// Material Card Component
const MaterialCard = ({
  material,
  isBookmarked,
  onToggleBookmark,
}: {
  material: StudyMaterial;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}) => {
  const getFileIcon = () => {
    if (material.fileType.includes('pdf')) return '📄';
    if (material.fileType.includes('word')) return '📝';
    if (material.fileType.includes('sheet') || material.fileType.includes('excel')) return '📊';
    if (material.fileType.includes('presentation') || material.fileType.includes('powerpoint')) return '📽️';
    if (material.fileType.includes('image')) return '🖼️';
    return '📎';
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        display: 'flex',
        alignItems: 'center',
        gap: 2,
        '&:hover': { boxShadow: 1 },
        transition: 'box-shadow 0.2s',
      }}
    >
      <Typography fontSize="2rem">{getFileIcon()}</Typography>
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography variant="subtitle2" fontWeight="bold" noWrap>
          {material.title}
        </Typography>
        <Typography variant="caption" color="text.secondary" display="block">
          {material.subject} • {material.teacher}
        </Typography>
        <Typography variant="caption" color="text.secondary">
          {formatFileSize(material.fileSize)} • {material.downloads} downloads
        </Typography>
      </Box>
      <Box sx={{ display: 'flex', gap: 0.5 }}>
        <Tooltip title="Download">
          <IconButton size="small" href={material.fileUrl} download>
            <Download />
          </IconButton>
        </Tooltip>
        <Tooltip title={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}>
          <IconButton size="small" onClick={onToggleBookmark}>
            {isBookmarked ? <Bookmark color="primary" /> : <BookmarkBorder />}
          </IconButton>
        </Tooltip>
      </Box>
    </Paper>
  );
};

// External Resource Card
const ExternalResourceCard = ({
  resource,
  isBookmarked,
  onToggleBookmark,
}: {
  resource: ExternalResource;
  isBookmarked: boolean;
  onToggleBookmark: () => void;
}) => {
  const categoryColors: Record<string, 'primary' | 'secondary' | 'success' | 'info'> = {
    reference: 'primary',
    practice: 'success',
    video: 'secondary',
    tool: 'info',
  };

  return (
    <Paper
      variant="outlined"
      sx={{
        p: 2,
        '&:hover': { boxShadow: 1 },
        transition: 'box-shadow 0.2s',
      }}
    >
      <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <Box sx={{ flex: 1 }}>
          <Typography variant="subtitle1" fontWeight="bold">
            {resource.title}
          </Typography>
          <Chip
            label={resource.category}
            color={categoryColors[resource.category] || 'default'}
            size="small"
            sx={{ mt: 0.5, mb: 1 }}
          />
          <Typography variant="body2" color="text.secondary">
            {resource.description}
          </Typography>
          {resource.subject && (
            <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
              Subject: {resource.subject}
            </Typography>
          )}
        </Box>
        <Box sx={{ display: 'flex', flexDirection: 'column', gap: 0.5 }}>
          <Tooltip title="Open">
            <IconButton size="small" href={resource.url} target="_blank">
              <OpenInNew />
            </IconButton>
          </Tooltip>
          <Tooltip title={isBookmarked ? 'Remove bookmark' : 'Add bookmark'}>
            <IconButton size="small" onClick={onToggleBookmark}>
              {isBookmarked ? <Bookmark color="primary" /> : <BookmarkBorder />}
            </IconButton>
          </Tooltip>
        </Box>
      </Box>
    </Paper>
  );
};

// Video Player Dialog
const VideoPlayerDialog = ({
  open,
  video,
  onClose,
}: {
  open: boolean;
  video: LectureVideo | null;
  onClose: () => void;
}) => {
  if (!video) return null;

  return (
    <Dialog open={open} onClose={onClose} maxWidth="md" fullWidth>
      <DialogTitle>
        <Box sx={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <Typography variant="h6" noWrap sx={{ flex: 1, pr: 2 }}>
            {video.title}
          </Typography>
          <IconButton onClick={onClose}>
            <Close />
          </IconButton>
        </Box>
      </DialogTitle>
      <DialogContent>
        <Box
          sx={{
            position: 'relative',
            paddingTop: '56.25%', // 16:9 aspect ratio
            bgcolor: 'black',
            borderRadius: 1,
            overflow: 'hidden',
          }}
        >
          <video
            controls
            style={{
              position: 'absolute',
              top: 0,
              left: 0,
              width: '100%',
              height: '100%',
            }}
            poster={video.thumbnailUrl}
          >
            <source src={video.videoUrl} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </Box>
        <Box sx={{ mt: 2 }}>
          <Typography variant="subtitle1" fontWeight="bold">
            Description
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {video.description}
          </Typography>
          <Box sx={{ display: 'flex', gap: 2, mt: 2, flexWrap: 'wrap' }}>
            <Chip label={video.subject} color="primary" />
            <Chip icon={<School fontSize="small" />} label={video.teacher} variant="outlined" />
            <Chip icon={<VideoLibrary fontSize="small" />} label={`${video.views} views`} variant="outlined" />
            <Chip
              icon={<Folder fontSize="small" />}
              label={new Date(video.uploadedAt).toLocaleDateString()}
              variant="outlined"
            />
          </Box>
        </Box>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose}>Close</Button>
        <Button href={video.videoUrl} download variant="outlined" startIcon={<Download />}>
          Download
        </Button>
      </DialogActions>
    </Dialog>
  );
};

// Main Component
export default function ResourcesSection() {
  const [activeTab, setActiveTab] = useState<'videos' | 'materials' | 'links'>('videos');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedSubject, setSelectedSubject] = useState<string>('all');
  const [selectedVideo, setSelectedVideo] = useState<LectureVideo | null>(null);
  const [videoOpen, setVideoOpen] = useState(false);
  const [bookmarks, setBookmarks] = useState<Set<string>>(new Set());

  const { data: videos, isLoading: videosLoading } = useLectureVideos(
    selectedSubject === 'all' ? undefined : selectedSubject
  );
  const { data: materials, isLoading: materialsLoading } = useStudyMaterials(
    selectedSubject === 'all' ? undefined : selectedSubject
  );
  const { data: externalResources, isLoading: linksLoading } = useExternalResources();

  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down('sm'));

  // Extract unique subjects from videos and materials
  const subjects = useMemo(() => {
    const allSubjects = new Set<string>();
    videos?.forEach((v) => allSubjects.add(v.subject));
    materials?.forEach((m) => allSubjects.add(m.subject));
    return Array.from(allSubjects).sort();
  }, [videos, materials]);

  // Filter functions
  const filteredVideos = useMemo(() => {
    if (!videos) return [];
    if (!searchQuery) return videos;
    return videos.filter(
      (v) =>
        v.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
        v.teacher.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [videos, searchQuery]);

  const filteredMaterials = useMemo(() => {
    if (!materials) return [];
    if (!searchQuery) return materials;
    return materials.filter(
      (m) =>
        m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        m.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [materials, searchQuery]);

  const filteredLinks = useMemo(() => {
    if (!externalResources) return [];
    if (!searchQuery) return externalResources;
    return externalResources.filter(
      (l) =>
        l.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
        l.description.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [externalResources, searchQuery]);

  // Bookmark toggle
  const toggleBookmark = (id: string) => {
    setBookmarks((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleVideoClick = (video: LectureVideo) => {
    setSelectedVideo(video);
    setVideoOpen(true);
  };

  const isLoading = videosLoading || materialsLoading || linksLoading;

  return (
    <Box sx={{ p: { xs: 1, sm: 2, md: 3 } }}>
      <Typography variant="h4" gutterBottom sx={{ display: 'flex', alignItems: 'center', gap: 1 }}>
        <School color="primary" />
        Learning Resources
      </Typography>

      {/* Search and Filter Bar */}
      <Paper sx={{ p: 2, mb: 3 }}>
        <Grid container spacing={2} alignItems="center">
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              fullWidth
              size="small"
              placeholder="Search resources..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <Search />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6, md: 4 }}>
            <TextField
              select
              fullWidth
              size="small"
              label="Filter by Subject"
              value={selectedSubject}
              onChange={(e) => setSelectedSubject(e.target.value)}
              SelectProps={{
                startAdornment: (
                  <FilterList fontSize="small" sx={{ mr: 1, color: 'text.secondary' }} />
                ),
              }}
            >
              <MenuItem value="all">All Subjects</MenuItem>
              {subjects.map((subject) => (
                <MenuItem key={subject} value={subject}>
                  {subject}
                </MenuItem>
              ))}
            </TextField>
          </Grid>
          <Grid size={{ xs: 12, md: 4 }}>
            <Tabs
              value={activeTab}
              onChange={(_, v) => setActiveTab(v)}
              variant={isMobile ? 'scrollable' : 'standard'}
              scrollButtons={isMobile ? 'auto' : false}
            >
              <Tab
                value="videos"
                label={`Videos (${filteredVideos.length})`}
                icon={<VideoLibrary fontSize="small" />}
                iconPosition="start"
              />
              <Tab
                value="materials"
                label={`Materials (${filteredMaterials.length})`}
                icon={<Description fontSize="small" />}
                iconPosition="start"
              />
              <Tab
                value="links"
                label={`Links (${filteredLinks.length})`}
                icon={<LinkIcon fontSize="small" />}
                iconPosition="start"
              />
            </Tabs>
          </Grid>
        </Grid>
      </Paper>

      {/* Content */}
      {isLoading ? (
        <Grid container spacing={2}>
          {[1, 2, 3, 4].map((i) => (
            <Grid size={{ xs: 12, sm: 6, md: 3 }} key={i}>
              <Skeleton variant="rectangular" height={200} />
            </Grid>
          ))}
        </Grid>
      ) : activeTab === 'videos' ? (
        filteredVideos.length === 0 ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <VideoLibrary sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                No videos found
              </Typography>
              <Typography color="text.secondary">
                {searchQuery
                  ? 'Try adjusting your search'
                  : 'No lecture videos available yet'}
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <Grid container spacing={2}>
            {filteredVideos.map((video) => (
              <Grid size={{ xs: 12, sm: 6, md: 4, lg: 3 }} key={video.id}>
                <VideoCard
                  video={video}
                  isBookmarked={bookmarks.has(video.id)}
                  onToggleBookmark={() => toggleBookmark(video.id)}
                  onClick={() => handleVideoClick(video)}
                />
              </Grid>
            ))}
          </Grid>
        )
      ) : activeTab === 'materials' ? (
        filteredMaterials.length === 0 ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <Description sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                No materials found
              </Typography>
              <Typography color="text.secondary">
                {searchQuery
                  ? 'Try adjusting your search'
                  : 'No study materials available yet'}
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <Box sx={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
            {filteredMaterials.map((material) => (
              <MaterialCard
                key={material.id}
                material={material}
                isBookmarked={bookmarks.has(material.id)}
                onToggleBookmark={() => toggleBookmark(material.id)}
              />
            ))}
          </Box>
        )
      ) : (
        filteredLinks.length === 0 ? (
          <Card>
            <CardContent sx={{ textAlign: 'center', py: 6 }}>
              <LinkIcon sx={{ fontSize: 64, color: 'text.disabled', mb: 2 }} />
              <Typography variant="h6" gutterBottom>
                No external resources found
              </Typography>
              <Typography color="text.secondary">
                {searchQuery
                  ? 'Try adjusting your search'
                  : 'No external resources available yet'}
              </Typography>
            </CardContent>
          </Card>
        ) : (
          <Grid container spacing={2}>
            {filteredLinks.map((resource) => (
              <Grid key={resource.id} size={{ xs: 12, sm: 6, md: 4 }}>
                <ExternalResourceCard
                  resource={resource}
                  isBookmarked={bookmarks.has(resource.id)}
                  onToggleBookmark={() => toggleBookmark(resource.id)}
                />
              </Grid>
            ))}
          </Grid>
        )
      )}

      <VideoPlayerDialog
        open={videoOpen}
        video={selectedVideo}
        onClose={() => {
          setVideoOpen(false);
          setSelectedVideo(null);
        }}
      />
    </Box>
  );
}
