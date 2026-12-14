import {
  Activity,
  BarChart3,
  BookOpen,
  CalendarClock,
  Clock,
  CloudDownload,
  Compass,
  Database,
  FileText,
  Film,
  FolderTree,
  Globe,
  HardDrive,
  Image as ImageIcon,
  Layers,
  LayoutDashboard,
  Link2,
  Mail,
  Megaphone,
  MessageSquare,
  MessageSquareText,
  Palette,
  Paperclip,
  PlaySquare,
  RefreshCw,
  Rss,
  Send,
  Settings,
  Shield,
  ShieldCheck,
  Upload,
  UserCog,
  Users,
  UsersRound,
  Video,
  Wrench,
} from 'lucide-react'
import { adminPathJoin } from '@/lib/adminPath'
import type { NavGroup } from '../types'

export function buildAdminNavGroups(adminPath = '/admin'): NavGroup[] {
  const p = (sub = '') => adminPathJoin(adminPath, sub)
  return [
    {
      title: '概览',
      items: [
        { title: '控制台', url: p(''), icon: LayoutDashboard },
        { title: '数据统计', url: p('/stats'), icon: BarChart3 },
      ],
    },
    {
      title: '业务管理',
      items: [
        {
          title: '内容管理',
          icon: Film,
          items: [
            { title: '视频管理', url: p('/manage/vod'), icon: Film },
            { title: '文章管理', url: p('/manage/art'), icon: FileText },
            { title: '专题管理', url: p('/manage/topic'), icon: Layers },
            { title: '演员管理', url: p('/manage/actor'), icon: UserCog },
            { title: '角色管理', url: p('/manage/role'), icon: Shield },
            { title: '漫画管理', url: p('/manage/manga'), icon: BookOpen },
            { title: '网站导航', url: p('/manage/website'), icon: Compass },
          ],
        },
        {
          title: '分类与会员',
          icon: Users,
          items: [
            { title: '分类管理', url: p('/manage/type'), icon: FolderTree },
            { title: '会员组', url: p('/manage/group'), icon: UsersRound },
            { title: '会员管理', url: p('/manage/user'), icon: Users },
          ],
        },
        {
          title: '互动管理',
          icon: MessageSquare,
          items: [
            { title: '评论管理', url: p('/manage/comment'), icon: MessageSquare },
            { title: '留言管理', url: p('/manage/gbook'), icon: MessageSquareText },
            { title: '站内消息', url: p('/manage/msg'), icon: Mail },
            { title: '友情链接', url: p('/manage/link'), icon: Link2 },
          ],
        },
        {
          title: '运营工具',
          icon: Wrench,
          items: [
            { title: '广告管理', url: p('/ads'), icon: Megaphone },
            { title: '播放器配置', url: p('/player'), icon: PlaySquare },
            { title: '安全设置', url: p('/safety'), icon: ShieldCheck },
            { title: '定时任务', url: p('/timming'), icon: CalendarClock },
            { title: 'URL 推送', url: p('/urlsend'), icon: Send },
            { title: '媒体库', url: p('/images'), icon: ImageIcon },
            { title: '域名设置', url: p('/domain'), icon: Globe },
          ],
        },
      ],
    },
    {
      title: '采集与系统',
      items: [
        {
          title: '采集中心',
          icon: CloudDownload,
          items: [
            { title: '添加采集节点', url: p('/collect'), icon: CloudDownload },
            { title: '全量采集', url: p('/collect-all'), icon: HardDrive },
            { title: '采集节点', url: p('/manage/collect'), icon: Video },
            { title: '文章采集', url: p('/cjrun'), icon: Rss },
            { title: '文章采集节点', url: p('/manage/cjnode'), icon: FileText },
          ],
        },
        {
          title: '系统与维护',
          icon: Settings,
          items: [
            { title: '系统设置', url: p('/setting'), icon: Settings },
            { title: '数据库', url: p('/database'), icon: Database },
            { title: '模板管理', url: p('/template'), icon: Palette },
            { title: '文件上传', url: p('/upload'), icon: Upload },
            { title: '缓存刷新', url: p('/make'), icon: RefreshCw },
            { title: '管理员', url: p('/manage/admin'), icon: UserCog },
          ],
        },
        {
          title: '日志与附件',
          icon: Activity,
          items: [
            { title: '访问日志', url: p('/manage/visit'), icon: Activity },
            { title: '播放日志', url: p('/manage/ulog'), icon: Clock },
            { title: '附件管理', url: p('/manage/annex'), icon: Paperclip },
          ],
        },
      ],
    },
  ]
}
