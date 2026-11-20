import { ImageResponse } from 'next/og';

export const alt = 'SheafPDF — private PDF tools that never upload your files';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#F6F4ED',
          padding: '68px 76px',
          position: 'relative',
        }}
      >
        <div
          style={{
            position: 'absolute',
            top: -120,
            right: -80,
            width: 420,
            height: 420,
            borderRadius: 999,
            background: '#D7F1E3',
            display: 'flex',
          }}
        />
        <div
          style={{
            position: 'absolute',
            bottom: -140,
            left: 260,
            width: 360,
            height: 360,
            borderRadius: 999,
            background: '#FCEBC8',
            display: 'flex',
          }}
        />

        <div style={{ display: 'flex', alignItems: 'center', gap: 18 }}>
          <div
            style={{
              width: 64,
              height: 64,
              borderRadius: 18,
              background: '#178A60',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FBFAF5',
              fontSize: 40,
              fontWeight: 600,
            }}
          >
            S
          </div>
          <div style={{ fontSize: 34, fontWeight: 600, color: '#151814', letterSpacing: -1 }}>
            SheafPDF
          </div>
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', maxWidth: 940 }}>
          <div
            style={{
              fontSize: 26,
              letterSpacing: 3,
              textTransform: 'uppercase',
              color: '#0F6E4C',
              fontWeight: 600,
            }}
          >
            Private by architecture
          </div>
          <div
            style={{
              marginTop: 18,
              fontSize: 78,
              lineHeight: 1.03,
              letterSpacing: -3,
              color: '#151814',
              fontWeight: 600,
            }}
          >
            PDF tools that never see your files.
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
          {['No uploads', 'No accounts', '3 free tasks a day'].map((label) => (
            <div
              key={label}
              style={{
                display: 'flex',
                padding: '12px 22px',
                borderRadius: 999,
                border: '2px solid #E4E0D4',
                background: '#FBFAF5',
                color: '#2B302A',
                fontSize: 24,
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    { ...size },
  );
}
