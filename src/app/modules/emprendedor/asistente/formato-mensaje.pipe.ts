import { Pipe, PipeTransform } from '@angular/core';
import { BloqueMensaje, formatearMensaje } from '../../../core/utils/formato-mensaje.util';

/** Pipe puro: el mensaje se formatea solo cuando cambia su contenido, no en cada detección de cambios */
@Pipe({ name: 'formatoMensaje', standalone: true })
export class FormatoMensajePipe implements PipeTransform {
  transform(contenido: string | null | undefined): BloqueMensaje[] {
    return formatearMensaje(contenido);
  }
}
