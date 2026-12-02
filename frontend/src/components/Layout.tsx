import { Activity, Bell, Boxes, Building2, CircleHelp, ClipboardList, Home, LayoutDashboard, LogOut, Map as MapIcon, Menu, MessageCircle, PlusCircle, Search, Settings, ShieldCheck, UserRound, X } from 'lucide-react'
import { Suspense, useEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { msg, t, useI18n } from '../i18n'
import logo from '../icon1.png'
import { api, apiAssetUrl } from '../services/api'
import { UploadImage } from './UploadImage'
import { useAppConfig } from '../services/config'
import { LanguageSwitcher } from './LanguageSwitcher'
import { PageErrorBoundary } from './PageErrorBoundary'
import { chatChangedEvent, notificationsChangedEvent } from '../utils/notifications'
import { canOpenAdmin, hasAnyPermission, hasPermission } from '../utils/permissions'

type PageHeader = {
  eyebrow: string
  title: string
  description: string
}

function navClass(name: string) {
  return ({ isActive }: { isActive: boolean }) => `${name}${isActive ? ' active' : ''}`
}

function pageHeader(pathname: string): PageHeader {
  if (pathname === '/') {
    return {
      eyebrow: msg('Início'),
      title: msg('Mural de achados e perdidos'),
      description: msg('Os casos mais recentes. Acompanhe, envie pistas ou reivindique sem expor seus contatos.'),
    }
  }

  if (pathname === '/items') {
    return {
      eyebrow: msg('Consulta pública'),
      title: msg('Buscar itens perdidos e encontrados'),
      description: msg('Filtre por local, categoria, data e status para encontrar casos publicados no ARGOS.'),
    }
  }

  if (pathname === '/map') {
    return {
      eyebrow: msg('Consulta pública'),
      title: msg('Mapa de casos'),
      description: msg('Veja no mapa do campus onde os itens foram perdidos ou encontrados.'),
    }
  }

  if (pathname === '/items/new') {
    return {
      eyebrow: msg('Publicação segura'),
      title: msg('Publicar item'),
      description: msg('Registre um item perdido ou encontrado com informações suficientes para ajudar na devolução.'),
    }
  }

  if (/^\/items\/\d+\/edit$/.test(pathname)) {
    return {
      eyebrow: msg('Publicação segura'),
      title: msg('Editar item'),
      description: msg('Atualize as informações públicas do caso. O tipo do caso não pode ser alterado.'),
    }
  }

  if (/^\/items\/\d+/.test(pathname)) {
    return {
      eyebrow: msg('Caso ARGOS'),
      title: msg('Detalhes do item'),
      description: msg('Confira dados do caso, envie pistas públicas ou reivindique com provas privadas.'),
    }
  }

  if (pathname === '/dashboard') {
    return {
      eyebrow: msg('Indicadores'),
      title: msg('Painel de operação'),
      description: msg('Acompanhe volumes, status e movimentações recentes dos casos.'),
    }
  }

  if (pathname === '/my-items') {
    return {
      eyebrow: msg('Meus casos'),
      title: msg('Itens que publiquei'),
      description: msg('Gerencie publicações, reivindicações recebidas e devoluções.'),
    }
  }

  if (pathname === '/notifications') {
    return {
      eyebrow: msg('Alertas'),
      title: msg('Notificações'),
      description: msg('Veja pistas, reivindicações e atualizações importantes dos casos acompanhados.'),
    }
  }

  if (pathname === '/profile') {
    return {
      eyebrow: msg('Identificação'),
      title: msg('Perfil'),
      description: msg('Mantenha dados mínimos de confiança para ajudar na comunicação protegida.'),
    }
  }

  if (pathname === '/settings') {
    return {
      eyebrow: msg('Preferências'),
      title: msg('Configurações'),
      description: msg('Ajuste idioma, tema, acessibilidade e notificações do ARGOS.'),
    }
  }

  if (pathname === '/admin') {
    return {
      eyebrow: msg('Administração'),
      title: msg('Moderação e gestão'),
      description: msg('Revise casos, usuários, solicitações de acesso e eventos de auditoria.'),
    }
  }

  if (pathname.startsWith('/messages')) {
    return {
      eyebrow: msg('Comunicação protegida'),
      title: msg('Mensagens'),
      description: msg('Converse em privado com quem publicou ou se interessou por um caso, sem expor e-mail ou telefone.'),
    }
  }

  if (pathname === '/organizations') {
    return {
      eyebrow: msg('Gestão institucional'),
      title: msg('Organizações e espaços'),
      description: msg('Cadastre organizações e espaços de achados e perdidos e convide quem vai geri-los.'),
    }
  }

  if (pathname === '/custody') {
    return {
      eyebrow: msg('Gestão institucional'),
      title: msg('Painel de custódia'),
      description: msg('Acompanhe os itens recebidos, guardados, transferidos e entregues pelos seus espaços.'),
    }
  }

  if (pathname === '/invite') {
    return {
      eyebrow: msg('Gestão institucional'),
      title: msg('Convite de gestão'),
      description: msg('Aceite o convite para gerir uma organização ou um espaço no ARGOS.'),
    }
  }

  if (pathname === '/admin/observability') {
    return {
      eyebrow: msg('Administração'),
      title: msg('Saúde do sistema'),
      description: msg('Tráfego, latência, erros, dependências e alertas automáticos da API.'),
    }
  }

  if (pathname === '/privacy') {
    return {
      eyebrow: msg('Privacidade'),
      title: msg('Resumo de privacidade'),
      description: msg('Entenda como o ARGOS protege dados pessoais e informações sensíveis.'),
    }
  }

  if (pathname === '/help') {
    return {
      eyebrow: msg('Ajuda'),
      title: msg('Como funciona'),
      description: msg('O caminho de quem perdeu e de quem encontrou um objeto, do primeiro aviso à devolução.'),
    }
  }

  return {
    eyebrow: msg('Operação ARGOS'),
    title: msg('Achados e perdidos'),
    description: msg('Resolva casos com busca, pistas públicas e reivindicações protegidas.'),
  }
}

/** Título da aba por página (leitores de tela anunciam ao navegar; o histórico do navegador fica legível). */
function documentTitle(pathname: string, header: PageHeader) {
  if (pathname === '/') return t('ARGOS - Achados e perdidos')
  if (pathname === '/login') return `${t('Entrar')} · ARGOS`
  if (pathname === '/reset-password') return `${t('Redefinir senha')} · ARGOS`
  return `${t(header.title)} · ARGOS`
}

function PageFooter({ supportEmail }: { supportEmail?: string | null }) {
  return (
    <footer className="site-footer">
      <nav aria-label={t('Rodapé')}>
        <Link to="/help">{t('Como funciona')}</Link>
        <Link to="/privacy">{t('Privacidade')}</Link>
        {supportEmail && <a href={`mailto:${supportEmail}`}>{t('Contato')}</a>}
      </nav>
      <small>{t('ARGOS · Achados e perdidos')}</small>
    </footer>
  )
}

function PageFallback() {
  return <p className="loading">{t('Carregando...')}</p>
}

export function Layout() {
  const { user, logout } = useAuth()
  const { t, language } = useI18n()
  const location = useLocation()
  const navigate = useNavigate()
  const config = useAppConfig()
  const header = pageHeader(location.pathname)
  const isFeed = location.pathname === '/'
  const [unreadCount, setUnreadCount] = useState(0)
  const [unreadChat, setUnreadChat] = useState(0)
  // Em tela estreita o menu completo fica recolhido atrás de um botão (no desktop ele está sempre aberto, ver CSS).
  const [menuOpen, setMenuOpen] = useState(false)
  const menuToggleRef = useRef<HTMLButtonElement | null>(null)
  const pendingTotal = unreadCount + unreadChat

  useEffect(() => setMenuOpen(false), [location.pathname])

  useEffect(() => {
    if (!menuOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setMenuOpen(false)
      menuToggleRef.current?.focus()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [menuOpen])

  useEffect(() => {
    // A página do caso define o próprio título (nome do item) quando carrega.
    if (/^\/items\/(?!new$)[^/]+$/.test(location.pathname)) return
    document.title = documentTitle(location.pathname, header)
  }, [location.pathname, language])

  useEffect(() => {
    if (!user) {
      setUnreadCount(0)
      return
    }
    let active = true
    const refresh = () => {
      api
        .get<{ total: number }>('/notifications/unread-count')
        .then((response) => active && setUnreadCount(response.data.total))
        .catch(() => undefined)
    }
    refresh()
    window.addEventListener(notificationsChangedEvent, refresh)
    return () => {
      active = false
      window.removeEventListener(notificationsChangedEvent, refresh)
    }
  }, [user?.id, location.pathname])

  useEffect(() => {
    if (!user) {
      setUnreadChat(0)
      return
    }
    let active = true
    const refresh = () => {
      api
        .get<{ total: number }>('/conversations/unread-count')
        .then((response) => active && setUnreadChat(response.data.total))
        .catch(() => undefined)
    }
    refresh()
    // Mensagens chegam sem navegação: o contador é relido a cada minuto com a aba visível.
    const timer = window.setInterval(() => document.visibilityState === 'visible' && refresh(), 60_000)
    window.addEventListener(chatChangedEvent, refresh)
    return () => {
      active = false
      window.clearInterval(timer)
      window.removeEventListener(chatChangedEvent, refresh)
    }
  }, [user?.id, location.pathname])

  async function handleLogout() {
    await logout()
    navigate('/items')
  }

  if (location.pathname === '/login' || location.pathname === '/reset-password') {
    return (
      <main className="auth-main">
        <LanguageSwitcher className="auth-language" />
        <PageErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </PageErrorBoundary>
      </main>
    )
  }

  return (
    <div className={`shell ${isFeed ? 'ig-shell' : ''}`}>
      <aside className={`sidebar ${isFeed ? 'ig-sidebar' : ''} ${menuOpen ? 'menu-open' : ''}`}>
        <div className="brand">
          <img src={logo} alt="ARGOS" />
          <div>
            <strong>ARGOS</strong>
            <span>{t('Achados e perdidos')}</span>
          </div>
        </div>
        {!isFeed && (
          <button
            ref={menuToggleRef}
            type="button"
            className="ghost sidebar-menu-toggle"
            aria-expanded={menuOpen}
            aria-controls="app-navigation"
            onClick={() => setMenuOpen((open) => !open)}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />} <span className="sidebar-menu-label">{t('Menu')}</span>
            {!menuOpen && pendingTotal > 0 && (
              <span className="nav-count" aria-label={t('{count} não lidas', { count: pendingTotal })}>{pendingTotal > 99 ? '99+' : pendingTotal}</span>
            )}
          </button>
        )}
        <nav id="app-navigation">
          <NavLink to="/" end className={navClass('nav-home')}><Home size={18} /> {t('Início')}</NavLink>
          <NavLink to="/items" className={navClass('nav-search')}><Search size={18} /> {t('Consulta pública')}</NavLink>
          <NavLink to="/map" className={navClass('nav-map')}><MapIcon size={18} /> {t('Mapa')}</NavLink>
          <NavLink to="/help" className={navClass('nav-help')}><CircleHelp size={18} /> {t('Como funciona')}</NavLink>
          {user && <NavLink to="/dashboard" className={navClass('nav-dashboard')}><LayoutDashboard size={18} /> {t('Dashboard')}</NavLink>}
          {hasPermission(user, 'items:create') && <NavLink to="/items/new" className={navClass('nav-create')}><PlusCircle size={18} /> {t('Publicar item')}</NavLink>}
          {user && <NavLink to="/my-items" className={navClass('nav-my-items')}><ClipboardList size={18} /> {t('Meus itens')}</NavLink>}
          {user && <NavLink to="/notifications" className={navClass('nav-notifications')}><Bell size={18} /> {t('Notificações')}
            {unreadCount > 0 && <span className="nav-count" aria-label={t('{count} não lidas', { count: unreadCount })}>{unreadCount > 99 ? '99+' : unreadCount}</span>}
          </NavLink>}
          {user && <NavLink to="/messages" className={navClass('nav-messages')}><MessageCircle size={18} /> {t('Mensagens')}
            {unreadChat > 0 && <span className="nav-count" aria-label={t('{count} não lidas', { count: unreadChat })}>{unreadChat > 99 ? '99+' : unreadChat}</span>}
          </NavLink>}
          {hasAnyPermission(user, 'custody:read') && <NavLink to="/custody" className={navClass('nav-custody')}><Boxes size={18} /> {t('Custódia')}</NavLink>}
          {(hasPermission(user, 'orgs:manage') || Boolean(user?.memberships?.length)) && <NavLink to="/organizations" className={navClass('nav-organizations')}><Building2 size={18} /> {t('Organizações')}</NavLink>}
          {user && <NavLink to="/profile" className={navClass('nav-profile')}><UserRound size={18} /> {t('Perfil')}</NavLink>}
          {user && <NavLink to="/settings" className={navClass('nav-settings')}><Settings size={18} /> {t('Configurações')}</NavLink>}
          {canOpenAdmin(user) && <NavLink to="/admin" end className={navClass('nav-admin')}><ShieldCheck size={18} /> {t('Administração')}</NavLink>}
          {hasPermission(user, 'platform:admin') && <NavLink to="/admin/observability" className={navClass('nav-observability')}><Activity size={18} /> {t('Saúde do sistema')}</NavLink>}
          {!user && <NavLink to="/login" className={navClass('nav-login-mobile')}><UserRound size={18} /> {t('Entrar')}</NavLink>}
        </nav>
        <LanguageSwitcher className="sidebar-language" />
        {user ? (
          <button className="ghost sidebar-auth-action" onClick={handleLogout}>
            <LogOut size={18} /> {t('Sair')}
          </button>
        ) : (
          <button className="primary sidebar-auth-action" onClick={() => navigate('/login')}>{t('Entrar')}</button>
        )}
      </aside>
      <main>
        <header className="topbar page-topbar">
          <div>
            <span className="eyebrow">{t(header.eyebrow)}</span>
            <h1>{t(header.title)}</h1>
            <p>{t(header.description)}</p>
          </div>
          <Link className="user-pill" to={user ? '/profile' : '/login'}>
            {apiAssetUrl(user?.avatarUrl) ? <UploadImage className="pill-avatar" url={user?.avatarUrl} loading="eager" /> : <UserRound size={18} />}
            {user?.name ?? t('Visitante')}
          </Link>
        </header>
        <PageErrorBoundary resetKey={location.pathname}>
          <Suspense fallback={<PageFallback />}>
            <Outlet />
          </Suspense>
        </PageErrorBoundary>
      </main>
      {/* Fora do <main>: só assim o rodapé é um marco "contentinfo" para leitores de tela. */}
      <PageFooter supportEmail={config?.supportEmail} />
    </div>
  )
}
