// Student Dashboard Component
import { useStudentDashboardOverview } from '../../hooks/useStudentData';
import { useAuthStore } from '../../stores/authStore';
import {
  LineChart, Line, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
  Radar, RadarChart, PolarGrid, PolarAngleAxis, PolarRadiusAxis
} from 'recharts';
import {
  Flame,
  Award,
  Clock,
  PlayCircle,
  CheckCircle2,
  Calendar,
  Briefcase,
  TrendingUp,
  Zap,
  BookOpen,
  Video,
  MapPin
} from 'lucide-react';
import clsx from 'clsx';

const CircularProgress = ({ value, max, text, color }: { value: number; max: number; text: string; color: string }) => {
  const radius = 36;
  const circumference = 2 * Math.PI * radius;
  const strokeDashoffset = circumference - (value / max) * circumference;

  return (
    <div className="relative flex items-center justify-center w-24 h-24">
      <svg className="w-full h-full transform -rotate-90">
        <circle cx="48" cy="48" r={radius} stroke="currentColor" strokeWidth="6" fill="transparent" className="text-gray-800" />
        <circle
          cx="48" cy="48" r={radius}
          stroke={color} strokeWidth="6" fill="transparent"
          strokeDasharray={circumference}
          strokeDashoffset={strokeDashoffset}
          className="transition-all duration-1000 ease-out"
        />
      </svg>
      <div className="absolute flex flex-col items-center justify-center text-center">
        <span className="text-xl font-bold">{text}</span>
      </div>
    </div>
  );
};

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const { data: dashboard, isLoading } = useStudentDashboardOverview();

  // Theming fixed to Dark Mode for the Canvas as requested for the baseline aesthetic
  const cardClass = "bg-[#161b22] border border-gray-800 rounded-2xl p-6 shadow-sm";

  if (isLoading || !dashboard) {
    return (
      <div className="flex items-center justify-center h-full min-h-[500px]">
        <div className="w-8 h-8 rounded-full animate-spin border-y-2 border-indigo-500"></div>
      </div>
    );
  }

  const { hero, assignmentsDue, progressCharts, recentGrades, schedule, attendancePercentage, aiCoachMessage, aiVideoRecLink } = dashboard;

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">

      {/* Top Hero Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Greeting & AI Prediction */}
        <div className={clsx(cardClass, "lg:col-span-2 relative overflow-hidden bg-gradient-to-br from-[#161b22] to-[#12161e]")}>
          <div className="relative z-10 flex flex-col justify-between h-full">
            <div>
              <h1 className="text-3xl font-extrabold tracking-tight text-white mb-2">
                Good morning, {user ? (user as any).firstName || user.name || 'Aisha' : 'Aisha'}! 🌟
              </h1>
              <p className="text-gray-400 text-lg">
                You have <span className="text-indigo-400 font-semibold">{hero.assignmentsDueThisWeek} assignments</span> due this week. Let's crush them!
              </p>
            </div>
            <div className="mt-6 p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20 flex items-start space-x-4">
              <div className="p-2 bg-indigo-500/20 rounded-lg text-indigo-400">
                <Award className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-indigo-300">Enterprise AI Insights</h3>
                <p className="text-indigo-200/80 text-sm mt-1">{hero.aiPrediction}</p>
              </div>
            </div>
          </div>
        </div>

        {/* KPI & Streak */}
        <div className={clsx(cardClass, "flex flex-col justify-between items-center text-center space-y-6")}>
          <div className="w-full flex justify-between items-center px-2">
            <div className="text-left">
              <p className="text-sm font-medium text-gray-500 uppercase tracking-wider">GPA / Mastery</p>
              <div className="flex items-center mt-1">
                <span className="text-3xl font-bold text-white">{hero.gpa}</span>
                <span className="text-gray-500 font-medium ml-1">/ {hero.gpaScale}</span>
              </div>
            </div>
            <CircularProgress value={hero.gpa} max={hero.gpaScale} text={`${hero.gpa}`} color="#8b5cf6" />
          </div>

          <div className="w-full h-12">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={hero.gpaSparkline.map((v, i) => ({ val: v, day: i }))}>
                <defs>
                  <linearGradient id="colorGpa" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#8b5cf6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#8b5cf6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <Area type="monotone" dataKey="val" stroke="#8b5cf6" strokeWidth={2} fillOpacity={1} fill="url(#colorGpa)" />
              </AreaChart>
            </ResponsiveContainer>
          </div>

          <div className="w-full bg-orange-500/10 border border-orange-500/20 rounded-xl p-3 flex items-center justify-center space-x-2">
            <Flame className="w-5 h-5 text-orange-500" />
            <span className="font-bold text-orange-400">{hero.streakDays}-Day Study Streak 🔥</span>
          </div>
        </div>
      </div>

      {/* Row 1: Due Today / This Week (Horizontal Scroll) */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-bold flex items-center"><Clock className="w-5 h-5 mr-2 text-indigo-400" /> Action Required</h2>
          <button className="text-sm text-indigo-400 hover:text-indigo-300 font-medium">View All Assignments</button>
        </div>

        {/* Horizontal scroll native container */}
        <div className="flex overflow-x-auto pb-4 gap-4 snap-x hide-scrollbar" style={{ scrollbarWidth: 'none', msOverflowStyle: 'none' }}>
          {assignmentsDue.map((assignment) => (
            <div key={assignment.id} className={clsx(
              "snap-start shrink-0 w-80 rounded-2xl p-5 border relative overflow-hidden transition-all hover:scale-[1.02]",
              assignment.status === 'Submitted' ? 'bg-[#161b22] border-green-500/30' :
                assignment.status === 'In Progress' ? 'bg-indigo-900/20 border-indigo-500/30' :
                  'bg-[#161b22] border-gray-700 hover:border-indigo-500/50'
            )}>
              <div className="flex justify-between items-start mb-3">
                <span className={clsx("text-xs font-semibold px-2 py-1 rounded-md",
                  assignment.type === 'MCQ' ? 'bg-purple-500/20 text-purple-400' :
                    assignment.type === 'Project' ? 'bg-emerald-500/20 text-emerald-400' :
                      'bg-blue-500/20 text-blue-400'
                )}>{assignment.subject}</span>

                {assignment.status === 'Submitted' && <CheckCircle2 className="w-5 h-5 text-green-500" />}
              </div>

              <h3 className="font-bold text-white text-lg leading-tight mb-4 min-h-[3rem]">{assignment.title}</h3>

              <div className="flex items-center justify-between mt-auto">
                <div className="text-sm text-gray-400 flex items-center">
                  <Calendar className="w-4 h-4 mr-1.5" />
                  {assignment.dueDate}
                </div>
                {assignment.status !== 'Submitted' && (
                  <button className="flex items-center bg-indigo-600 hover:bg-indigo-500 text-white px-3 py-1.5 rounded-lg text-sm font-medium transition-colors">
                    <PlayCircle className="w-4 h-4 mr-1.5" /> Start
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Row 2: Academic Snapshot */}
      <div>
        <h2 className="text-xl font-bold flex items-center mb-4"><TrendingUp className="w-5 h-5 mr-2 text-indigo-400" /> Academic Snapshot</h2>
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">

          {/* Progression Line Chart */}
          <div className={clsx(cardClass, "lg:col-span-2 flex flex-col")}>
            <h3 className="text-sm font-medium text-gray-400 mb-4">Subject Performance Over Time</h3>
            <div className="flex-1 min-h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={progressCharts.lineData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#30363d" vertical={false} />
                  <XAxis dataKey="week" stroke="#8b949e" tick={{ fill: '#8b949e' }} axisLine={false} tickLine={false} />
                  <YAxis hide domain={['dataMin - 5', 'dataMax + 5']} />
                  <Tooltip contentStyle={{ backgroundColor: '#161b22', borderColor: '#30363d', color: '#fff' }} />
                  <Line type="monotone" dataKey="Math" stroke="#3b82f6" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="Science" stroke="#10b981" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
                  <Line type="monotone" dataKey="English" stroke="#f59e0b" strokeWidth={3} dot={false} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Radar Chart Strengths */}
          <div className={clsx(cardClass, "flex flex-col")}>
            <h3 className="text-sm font-medium text-gray-400 mb-4 text-center">Core Strengths</h3>
            <div className="flex-1 min-h-[250px]">
              <ResponsiveContainer width="100%" height="100%">
                <RadarChart cx="50%" cy="50%" outerRadius="70%" data={progressCharts.radarData}>
                  <PolarGrid stroke="#30363d" />
                  <PolarAngleAxis dataKey="subject" tick={{ fill: '#8b949e', fontSize: 11 }} />
                  <PolarRadiusAxis angle={30} domain={[0, 100]} tick={false} axisLine={false} />
                  <Radar name="Aisha" dataKey="skill" stroke="#8b5cf6" fill="#8b5cf6" fillOpacity={0.4} />
                </RadarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Recent Results */}
          <div className={clsx(cardClass, "flex flex-col")}>
            <h3 className="text-sm font-medium text-gray-400 mb-4">Recent Results</h3>
            <div className="flex-1 space-y-3 overflow-y-auto">
              {recentGrades.map((grade) => (
                <div key={grade.id} className="flex items-center justify-between p-2.5 rounded-xl bg-[#0d1117] border border-gray-800">
                  <div>
                    <p className="font-semibold text-sm text-gray-200 line-clamp-1">{grade.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{grade.date}</p>
                  </div>
                  <span className={clsx(
                    "font-bold text-sm px-2 py-1 rounded",
                    grade.scoreValue >= 90 ? "bg-green-500/10 text-green-400" :
                      grade.scoreValue >= 80 ? "bg-blue-500/10 text-blue-400" :
                        "bg-orange-500/10 text-orange-400"
                  )}>
                    {grade.scoreText}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Row 3: Live Schedule & AI Coaching */}
      <div>
        <h2 className="text-xl font-bold flex items-center mb-4"><Zap className="w-5 h-5 mr-2 text-indigo-400" /> Live & Motivational</h2>
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

          {/* Today's Schedule */}
          <div className={clsx(cardClass, "lg:col-span-2 flex flex-col")}>
            <h3 className="text-sm font-medium text-gray-400 mb-4">Today's Schedule</h3>
            <div className="flex flex-col space-y-3">
              {schedule.map((item, idx) => (
                <div key={item.id} className={clsx(
                  "flex items-center justify-between p-4 rounded-xl border relative overflow-hidden",
                  idx === 0 ? "bg-indigo-900/20 border-indigo-500/40" : "bg-[#0d1117] border-gray-800"
                )}>
                  {idx === 0 && <div className="absolute left-0 top-0 bottom-0 w-1 bg-indigo-500"></div>}

                  <div className="flex items-center space-x-4">
                    <div className="text-center w-16 shrink-0">
                      <p className="text-sm font-medium text-gray-300">{item.startTime}</p>
                    </div>
                    <div className="w-px h-8 bg-gray-700"></div>
                    <div>
                      <p className={clsx("font-bold", idx === 0 ? "text-indigo-300" : "text-gray-200")}>{item.subject}</p>
                      <div className="flex items-center text-xs text-gray-500 mt-1 space-x-3">
                        <span className="flex items-center"><Briefcase className="w-3 h-3 mr-1" />{item.teacherName || 'Self-Study'}</span>
                        <span className="flex items-center"><MapPin className="w-3 h-3 mr-1" />{item.room}</span>
                      </div>
                    </div>
                  </div>

                  {item.isLive && (
                    <button className="flex items-center px-4 py-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-medium rounded-lg transition-colors shadow-sm">
                      <Video className="w-4 h-4 mr-2" /> Join Class
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* AI Coach & Attendance */}
          <div className="flex flex-col space-y-6">

            {/* Attendance Summary */}
            <div className={clsx(cardClass, "flex items-center justify-between p-6")}>
              <div>
                <h3 className="text-sm font-medium text-gray-400">Term Attendance</h3>
                <p className="text-3xl font-bold text-white mt-1">{attendancePercentage}%</p>
                <p className="text-xs text-green-400 mt-1">Excellent standing</p>
              </div>
              <div className="w-16 h-16 rounded-full bg-green-500/10 flex items-center justify-center border border-green-500/20">
                <CheckCircle2 className="w-8 h-8 text-green-500" />
              </div>
            </div>

            {/* AI Coach */}
            <div className={clsx(cardClass, "flex-1 bg-gradient-to-br from-purple-900/20 to-indigo-900/10 border-indigo-500/20")}>
              <div className="flex items-center mb-4">
                <div className="p-2 bg-indigo-500/20 rounded-lg mr-3">
                  <BookOpen className="w-5 h-5 text-indigo-400" />
                </div>
                <h3 className="text-sm font-bold text-indigo-300">AI Study Coach</h3>
              </div>
              <p className="text-gray-300 text-sm leading-relaxed mb-4">
                {aiCoachMessage}
              </p>
              <a href={aiVideoRecLink} target="_blank" rel="noreferrer" className="inline-flex w-full items-center justify-center px-4 py-2 bg-[#161b22] border border-gray-700 hover:border-indigo-500 text-gray-300 hover:text-white rounded-xl text-sm font-medium transition-all">
                <PlayCircle className="w-4 h-4 mr-2 text-indigo-400" />
                Watch Recap Lesson
              </a>
            </div>
          </div>

        </div>
      </div>

    </div>
  );
}
