import type { RefObject } from 'react'
import { handleDirectionalFocusNavigation } from '../../app/directionalFocusNavigation.ts'
import { Download, Upload } from 'lucide-react'
import AnimatedButton from '../../motion/AnimatedButton.tsx'
import AnimatedReveal from '../../motion/AnimatedReveal.tsx'
import AnimatedStateSwap from '../../motion/AnimatedStateSwap.tsx'
import AnimatedStaggerGroup from '../../motion/AnimatedStaggerGroup.tsx'
import BusyIndicator from '../../motion/BusyIndicator.tsx'

interface UploadDataTransferPanelProps {
  savedGamesCount: number
  totalSolved: number
  galleryMotifsCount: number
  collectionsCount: number
  isExportingBackup: boolean
  isLoadingBackupFiles: boolean
  isImportingBackup: boolean
  statusMessage: string | null
  onExportBackup: () => void
  onOpenBackupImport: () => void
  exportActionRef?: RefObject<HTMLButtonElement>
  importActionRef?: RefObject<HTMLButtonElement>
}

export default function UploadDataTransferPanel({
  savedGamesCount,
  totalSolved,
  galleryMotifsCount,
  collectionsCount,
  isExportingBackup,
  isLoadingBackupFiles,
  isImportingBackup,
  statusMessage,
  onExportBackup,
  onOpenBackupImport,
  exportActionRef,
  importActionRef,
}: UploadDataTransferPanelProps) {
  const statusStateKey = isExportingBackup
    ? 'exporting'
    : isLoadingBackupFiles
      ? 'loading-backups'
      : isImportingBackup
      ? 'importing'
      : statusMessage
        ? 'success'
        : 'idle'

  return (
    <AnimatedStaggerGroup
      as="section"
      className="selection-backup"
      aria-label="Backup, Import und Export"
      level="medium"
    >
      <div className="selection-backup-actions" onKeyDown={handleDirectionalFocusNavigation}>
        <AnimatedButton
          ref={exportActionRef}
          onClick={onExportBackup}
          disabled={isImportingBackup || isLoadingBackupFiles}
          busy={isExportingBackup}
          busyLabel="Exportiere Backup ..."
          data-app-tooltip={`${savedGamesCount} Spielstände, ${totalSolved} Siege, ${galleryMotifsCount} Motive, ${collectionsCount} Sammlungen, Tags und Bilddaten sichern. Nur die 3 neuesten lokalen Backups bleiben erhalten.`}
          data-app-tooltip-position="top"
          reveal
          revealLevel="subtle"
        >
          <Download aria-hidden="true" /> Backup exportieren
        </AnimatedButton>
        <AnimatedButton
          ref={importActionRef}
          onClick={onOpenBackupImport}
          disabled={isExportingBackup}
          busy={isImportingBackup || isLoadingBackupFiles}
          busyLabel={isLoadingBackupFiles ? 'Lade Backups ...' : 'Importiere Backup ...'}
          data-app-tooltip="Lokales Backup auswählen. Import ersetzt den aktuellen Datenstand komplett."
          data-app-tooltip-position="top"
          reveal
          revealLevel="subtle"
        >
          <Upload aria-hidden="true" /> Backup importieren
        </AnimatedButton>
      </div>

      <AnimatedStateSwap stateKey={statusStateKey} className="selection-backup-status">
        {isExportingBackup ? (
          <AnimatedReveal
            as="div"
            className="data-transfer-status is-busy"
            role="status"
            aria-live="polite"
            level="subtle"
          >
            <BusyIndicator />
            Backup wird exportiert ...
          </AnimatedReveal>
        ) : isLoadingBackupFiles ? (
          <AnimatedReveal
            as="div"
            className="data-transfer-status is-busy"
            role="status"
            aria-live="polite"
            level="subtle"
          >
            <BusyIndicator />
            Vorhandene Backups werden geladen ...
          </AnimatedReveal>
        ) : isImportingBackup ? (
          <AnimatedReveal
            as="div"
            className="data-transfer-status is-busy"
            role="status"
            aria-live="polite"
            level="subtle"
          >
            <BusyIndicator />
            Backup wird importiert ...
          </AnimatedReveal>
        ) : statusMessage ? (
          <AnimatedReveal
            as="div"
            className="data-transfer-status is-success"
            role="status"
            aria-live="polite"
            level="subtle"
          >
            {statusMessage}
          </AnimatedReveal>
        ) : null}
      </AnimatedStateSwap>
    </AnimatedStaggerGroup>
  )
}
