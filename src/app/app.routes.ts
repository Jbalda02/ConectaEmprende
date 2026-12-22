import { Routes } from '@angular/router';
import { LoginComponent } from './modules/auth/login/login.component';
import { RegisterComponent } from './modules/auth/register/register.component';
import { InicioComponent } from './modules/landing/inicio/inicio.component';
import { EmprendimientosComponent } from './modules/landing/emprendimientos/emprendimientos.component';
import { StartupsComponent } from './modules/landing/startups/startups.component';
import { StartupsDetailComponent } from './modules/landing/startups-detail/startups-detail.component';
import { BlogComponent } from './modules/landing/blog/blog.component';
import { AdminDashboardComponent } from './modules/admin/admin-dashboard/admin-dashboard.component';
import { EventosComponent } from './modules/landing/eventos/eventos.component';
import { EventoDetailComponent } from './modules/landing/evento-detail/evento-detail.component';
import { AdminBlogComponent } from './modules/admin/admin-blog/admin-blog.component';
import { BlogCreateComponent } from './modules/admin/blog-create/blog-create.component';
import { BlogDetailComponent } from './modules/landing/blog-detail/blog-detail.component';
import { AdminEmprendimientosComponent } from './modules/admin/admin-emprendimientos/admin-emprendimientos.component';
import { GestionEmprendedor } from './modules/emprendedor/gestion-emprendedor/tabs-emprendedor/gestion-emprendedor.component';
import { RoadmapComponent } from './modules/landing/roadmap/roadmap.component';
import { AdminConsumoIaComponent } from './modules/admin/admin-consumo-ia/admin-consumo-ia.component';
import { AdminAutoevaluacionComponent } from './modules/admin/admin-autoevaluacion/admin-autoevaluacion.component';
import { RoleGuard } from './core/services/role.guard';
import { AuthGuard } from './core/services/auth.guard';
import { SesionGuard } from './core/services/sesion.guard';
import { AccesoDenegadoComponent } from './shared/components/acceso-denegado/acceso-denegado.component';
import { AdminSolicitudesComponent } from './modules/admin/admin-solicitudes/admin-solicitudes.component';
import { EmprendimientoDetailComponent } from './modules/landing/emprendimiento-detail/emprendimiento-detail.component';
import { EvaluacionComponent } from './modules/landing/evaluacion/evaluacion.component';
import { AdminEventoComponent } from './modules/admin/eventoAdmin/admin-evento/admin-evento.component';
import { ValoracionComponent } from './modules/landing/valoracion/valoracion.component';
import { AutoevaluacionComponent } from './modules/emprendedor/autoevaluacion/autoevaluacion.component';
import { RecuperarContrasenaComponent } from './modules/auth/recuperar-contrasena/recuperar-contrasena.component';
import { RestablecerContrasenaComponent } from './modules/auth/restablecer-contrasena/restablecer-contrasena.component';
import { AdminCatalogosComponent } from './modules/admin/admin-catalogos/admin-catalogos.component';
import { AdminUmbralComponent } from './modules/admin/admin-umbral/admin-umbral.component';
import { ResultadoAutoevaluacionComponent } from './modules/emprendedor/resultado-autoevaluacion/resultado-autoevaluacion.component';
import { RoadmapEmprendedorComponent } from './modules/emprendedor/roadmap-emprendedor/roadmap-emprendedor.component';
import { MisRoadmapsComponent } from './modules/emprendedor/mis-roadmaps/mis-roadmaps.component';
import { AsistenteComponent } from './modules/emprendedor/asistente/asistente.component';

export const routes: Routes = [
  { path: '', redirectTo: 'inicio', pathMatch: 'full' },
  { path: 'acceso-denegado', component: AccesoDenegadoComponent },

  // Autenticación
  { path: 'login', component: LoginComponent, canActivate: [AuthGuard] },
  { path: 'register', component: RegisterComponent, canActivate: [AuthGuard] },
  // Recuperación de contraseña (RF-36). 'restablecer-contrasena' es la ruta del enlace del correo
  { path: 'recuperar-contrasena', component: RecuperarContrasenaComponent, canActivate: [AuthGuard] },
  { path: 'restablecer-contrasena', component: RestablecerContrasenaComponent, canActivate: [AuthGuard] },

  // Landing pública
  { path: 'inicio', component: InicioComponent },
  { path: 'emprendimientos', component: EmprendimientosComponent },
  { path: 'emprendimientos/:id', component: EmprendimientoDetailComponent },
  { path: 'startups', component: StartupsComponent },
  { path: 'startups/:id', component: EmprendimientoDetailComponent },
  { path: 'blog', component: BlogComponent },
  { path: 'blog/:id', component: BlogDetailComponent },
  { path: 'eventos', component: EventosComponent },
  { path: 'eventos/:id', component: EventoDetailComponent },
  // Valoración por código QR (RF-07): el token se resuelve con GET /v1/qr/{token}
  { path: 'valoracion/qr/:token', component: ValoracionComponent },
  { path: 'valoracion/:id', component: ValoracionComponent },
  // Guía pública de las fases de un emprendimiento (estática); el roadmap personal es emprendedor/roadmap
  {path: 'roadmap', component: RoadmapComponent},
  // Resultado de la autoevaluación (RF-08, T4.6): dueño o administrador (el backend responde 403 a los
  // demás). Va antes de la ruta de dos parámetros, que también coincidiría con 'resultado/:id'
  {
    path: 'autoevaluacion/resultado/:idAutoevaluacion', component: ResultadoAutoevaluacionComponent,
    canActivate: [SesionGuard], data: { avisoLogin: 'Inicia sesión para ver el resultado de la autoevaluación.' }
  },
  // Exige sesión: el backend solo acepta la autoevaluación del dueño o de un administrador (docs/api/qr.md, 4.2)
  {
    path: 'autoevaluacion/:idEmprendimiento/:idRespuestaValoracion', component: AutoevaluacionComponent,
    canActivate: [SesionGuard], data: { avisoLogin: 'Inicia sesión para responder la autoevaluación de tu emprendimiento.' }
  },



  // Emprendedor
  { path: 'emprendedor/gestion', component: GestionEmprendedor, canActivate: [RoleGuard], data: { roles: ['EMPRENDEDOR'] } },
  // Sprint 5: roadmap adaptativo (RF-12 a RF-17; consolidado RF-16) y asistente con IA (RF-18 a RF-22)
  { path: 'emprendedor/roadmap', component: MisRoadmapsComponent, canActivate: [RoleGuard], data: { roles: ['EMPRENDEDOR'] } },
  { path: 'emprendedor/roadmap/:id', component: RoadmapEmprendedorComponent, canActivate: [RoleGuard], data: { roles: ['EMPRENDEDOR'] } },
  { path: 'emprendedor/asistente', component: AsistenteComponent, canActivate: [RoleGuard], data: { roles: ['EMPRENDEDOR'] } },

  // Administración
  { path: 'admin', component: AdminDashboardComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/evento', component: AdminEventoComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/blog', component: AdminBlogComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/blog/create', component: BlogCreateComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/blog/edit/:id', component: BlogCreateComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/emprendimientos', component: AdminEmprendimientosComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/solicitudes', component: AdminSolicitudesComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  { path: 'admin/autoevaluacion', component: AdminAutoevaluacionComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  // Catálogos del perfil de emprendedor: sector, etapa y objetivo (RF-02, T3.4)
  { path: 'admin/catalogos', component: AdminCatalogosComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  // Umbral que dispara la solicitud de autoevaluación (RF-11b, T4.8)
  { path: 'admin/umbral-autoevaluacion', component: AdminUmbralComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } },
  // RF-33: consumo de IA (tokens) y costo estimado
  { path: 'admin/consumo-ia', component: AdminConsumoIaComponent, canActivate: [RoleGuard], data: { roles: ['ADMINISTRADOR'] } }
];