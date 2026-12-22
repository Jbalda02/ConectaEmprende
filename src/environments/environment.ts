export const environment  = {
    api_url: 'http://localhost:8080',
    api_auth: '/v1/auth',
    api_blog: '/v1/blog',
    api_eventos: '/v1/eventos',
    api_emprendimientos: '/v1/emprendimientos',
    api_notificaciones: '/v1/notificacion',
    api_mi_emprendimiento: '/v1/mi-emprendimiento',
    api_solicitudes: '/v1/solicitudes',
    api_tipos: '/v1/tipos-emprendimiento',
    api_categorias: '/v1/categorias',
    api_usuarios: '/v1/usuarios',
    api_provincia:'/v1/provincia',
    api_ciudades:'/v1/ciudad',
    api_formularios:'/v1/formularios',
    // Sprint 3: catálogos del perfil de emprendedor (RF-02) y consentimiento de IA (RF-38)
    api_catalogos: '/v1/catalogos',
    api_consentimiento_ia: '/v1/consentimiento-ia',
    // Sprint 4: código QR de valoración de cada emprendimiento (RF-06, RF-07, RF-09)
    api_qr: '/v1/qr',
    // Sprint 4: resultado de la autoevaluación (RF-08) y umbral de disparo (RF-11b), docs/api/autoevaluacion.md
    api_autoevaluacion: '/v1/autoevaluacion',
    api_admin_parametros: '/v1/admin/parametros',
    // Sprint 5: roadmap adaptativo (RF-12 a RF-17) y asistente con IA (RF-18 a RF-22), docs/api/roadmap.md y asistente.md
    api_roadmap: '/v1/roadmap',
    api_asistente: '/v1/asistente',
    // Consumo de IA y costo estimado para el administrador (RF-33), docs/api/consumo-ia.md
    api_admin_consumo_ia: '/v1/admin/consumo-ia',
    // Aviso de sesión por vencer (RF-39): minutos antes del `exp` del JWT en que aparece el aviso
    sesion_aviso_minutos: 5,
    version: 'development'
};
