import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { of } from 'rxjs';
import { Notificacion } from '../../../../core/types/notificacion.types';
import { AutoevaluacionComponent } from '../../autoevaluacion/autoevaluacion.component';

import { SeccionMensajeriaComponent } from './seccion-mensajeria.component';
import { PROVEEDORES_PRUEBA } from '../../../../../testing/proveedores-prueba';

describe('SeccionMensajeriaComponent', () => {
  let component: SeccionMensajeriaComponent;
  let fixture: ComponentFixture<SeccionMensajeriaComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SeccionMensajeriaComponent],
      providers: PROVEEDORES_PRUEBA
    })
    .compileComponents();
    
    fixture = TestBed.createComponent(SeccionMensajeriaComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
    TestBed.inject(HttpTestingController).match(() => true).forEach((r) => r.flush({ content: [], pageable: { length: 0, size: 10, page: 0, lastPage: 0 } }));
  });

  describe('solicitud de autoevaluación (T4.5, docs/api/autoevaluacion.md sección 1)', () => {
    function notificacion(extra: Partial<Notificacion> = {}): Notificacion {
      return {
        id: 3, titulo: 'Autoevaluación requerida', mensaje: 'Recibiste una valoración baja', enlace: '24', leida: false,
        fechaCreacion: '2026-11-29T10:00:00', fechaLectura: null, prioridad: null, tipoNombre: 'Autoevaluación Requerida',
        icono: null, color: null, metadata: { idValoracion: 24, promedio: 1.67, umbral: 2.0, canalOrigen: 'QR' },
        emprendimientoId: 5, nombreEmprendimiento: 'Café', solicitudId: null, motivo: null, observaciones: null, ...extra
      };
    }

    beforeEach(() => {
      const http = TestBed.inject(HttpTestingController);
      http.match(() => true).forEach((r) => r.flush({ content: [notificacion()], pageable: { length: 1, size: 10, page: 0, lastPage: 0 } }));
      fixture.detectChanges();
    });

    it('muestra el promedio, el umbral y el canal de la valoración', () => {
      expect(component.detalleSolicitud(notificacion())).toBe('Promedio 1,67 de 5 (umbral 2,0) · valoración por código QR');
      const detalle = (fixture.nativeElement as HTMLElement).querySelector('.notificacion-detalle-autoevaluacion');
      expect(detalle?.textContent).toContain('Promedio 1,67 de 5');
    });

    it('sin metadata (notificaciones anteriores) no muestra el detalle', () => {
      expect(component.detalleSolicitud(notificacion({ metadata: null }))).toBe('');
      expect(component.detalleSolicitud(notificacion({ tipoNombre: 'Otro', titulo: 'Otro' }))).toBe('');
    });

    it('abre la autoevaluación con el id de la valoración y, al enviarla, su resultado', () => {
      const dialogo = fixture.debugElement.injector.get(MatDialog);
      const abrir = spyOn(dialogo, 'open').and.returnValue({ afterClosed: () => of({ success: true, idAutoevaluacion: 25 }) } as never);
      const navegar = spyOn(TestBed.inject(Router), 'navigate').and.resolveTo(true);
      component.abrirNotificacion(notificacion());
      expect(abrir.calls.mostRecent().args[0]).toBe(AutoevaluacionComponent);
      expect((abrir.calls.mostRecent().args[1] as { data: unknown }).data).toEqual({ idEmprendimiento: 5, idRespuestaValoracion: 24 });
      expect(navegar).toHaveBeenCalledWith(['/autoevaluacion/resultado', 25]);
    });
  });
});
