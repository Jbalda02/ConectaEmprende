import { HttpContextToken, HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { throwError } from 'rxjs';
import { catchError, switchMap } from 'rxjs/operators';
import { SolicitudConsentimientoIaService } from '../services/solicitud-consentimiento-ia.service';
import { CODIGO_CONSENTIMIENTO_REQUERIDO } from '../types/consentimiento-ia.types';
import { leerErrorApi } from '../utils/api-error.util';

/** Marca el reintento tras aceptar: si vuelve a fallar, el error llega a la pantalla sin otro diálogo */
export const REINTENTO_CONSENTIMIENTO_IA = new HttpContextToken<boolean>(() => false);

/**
 * Cualquier función de IA (generar o regenerar el roadmap, `POST /v1/roadmap/emprendimiento/{id}/generar`
 * y `/regenerar`; enviar un mensaje al asistente, `POST /v1/asistente/mensajes`) responde 403
 * CONSENTIMIENTO_REQUERIDO si el emprendedor no tiene un consentimiento vigente (RF-38, RNF-16).
 * En lugar de mostrar un error genérico, se abre el diálogo de consentimiento y, si el usuario
 * acepta, se repite la petición una vez. Si rechaza, cierra el diálogo o es un administrador, la
 * pantalla recibe el error original con el `message` del backend.
 */
export const consentimientoIaInterceptor: HttpInterceptorFn = (req, next) => {
  const solicitud = inject(SolicitudConsentimientoIaService);

  return next(req).pipe(
    catchError((err: unknown) => {
      const error = leerErrorApi(err);
      const requiere =
        err instanceof HttpErrorResponse && err.status === 403 && error.codigo === CODIGO_CONSENTIMIENTO_REQUERIDO;
      if (!requiere || req.context.get(REINTENTO_CONSENTIMIENTO_IA) || !solicitud.puedeSolicitar()) {
        return throwError(() => err);
      }

      return solicitud.solicitar(error.message).pipe(
        switchMap((estado) =>
          estado?.vigente
            ? next(req.clone({ context: req.context.set(REINTENTO_CONSENTIMIENTO_IA, true) }))
            : throwError(() => err)
        )
      );
    })
  );
};
