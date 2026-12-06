import { NextResponse } from 'next/server';
import { query } from '@/lib/db';

export async function GET() {
  try {
    const projects = await query(`
      SELECT 
        p.*,
        COUNT(DISTINCT r.id) as total_reports,
        MAX(r.tanggal) as latest_report_date,
        COALESCE((
          SELECT SUM(dp.volume_harian)
          FROM daily_progress dp
          JOIN daily_reports dr ON dp.daily_report_id = dr.id
          JOIN job_items ji ON dp.job_item_id = ji.id
          WHERE dr.project_id = p.id
            AND p.target_perencanaan IS NOT NULL
            AND p.target_perencanaan != ''
            AND LOWER(TRIM(ji.nama_item)) = LOWER(TRIM(p.target_perencanaan))
        ), 0) as realisasi_panjang_pipa
      FROM projects p
      LEFT JOIN daily_reports r ON p.id = r.project_id
      GROUP BY p.id
      ORDER BY p.id DESC
    `);

    return NextResponse.json(projects);
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const body = await request.json();
    const { 
      nama_pekerjaan, 
      no_spp, 
      tanggal_spp, 
      waktu_pelaksanaan, 
      pelaksana,
      pengawas_bagian,
      kepala_seksi_bagian,
      target_perencanaan,
      target_panjang_pipa,
      status
    } = body;

    if (!nama_pekerjaan) {
      return NextResponse.json({ error: 'Nama pekerjaan wajib diisi' }, { status: 400 });
    }

    const parsedTargetPanjang =
      target_panjang_pipa !== null && target_panjang_pipa !== undefined && target_panjang_pipa !== ''
        ? parseFloat(target_panjang_pipa)
        : null;
    const projectStatus = status === 'selesai' ? 'selesai' : 'proses';

    const result = await query(
      `INSERT INTO projects (nama_pekerjaan, no_spp, tanggal_spp, waktu_pelaksanaan, pelaksana, pengawas_bagian, kepala_seksi_bagian, target_perencanaan, target_panjang_pipa, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        nama_pekerjaan,
        no_spp || null,
        tanggal_spp || null,
        waktu_pelaksanaan ? parseInt(waktu_pelaksanaan, 10) : null,
        pelaksana || null,
        pengawas_bagian || null,
        kepala_seksi_bagian || null,
        target_perencanaan || null,
        !isNaN(parsedTargetPanjang) ? parsedTargetPanjang : null,
        projectStatus,
      ]
    );

    return NextResponse.json({
      id: result.insertId,
      nama_pekerjaan,
      no_spp,
      tanggal_spp,
      waktu_pelaksanaan,
      pelaksana,
      pengawas_bagian,
      kepala_seksi_bagian,
      target_perencanaan,
      target_panjang_pipa: !isNaN(parsedTargetPanjang) ? parsedTargetPanjang : null,
      status: projectStatus,
    }, { status: 201 });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(request) {
  try {
    const body = await request.json();
    const { 
      action,
      id, 
      nama_pekerjaan, 
      no_spp, 
      tanggal_spp, 
      waktu_pelaksanaan, 
      pelaksana,
      pengawas_bagian,
      kepala_seksi_bagian,
      target_perencanaan,
      target_panjang_pipa,
      status
    } = body;

    if (action === 'update_status') {
      if (!id || !['proses', 'selesai'].includes(status)) {
        return NextResponse.json({ error: 'ID proyek dan status valid (proses/selesai) wajib diisi' }, { status: 400 });
      }
      await query(`UPDATE projects SET status = ? WHERE id = ?`, [status, id]);
      return NextResponse.json({ success: true, status, message: `Status proyek diubah menjadi ${status}` });
    }

    if (!id || !nama_pekerjaan) {
      return NextResponse.json({ error: 'ID dan Nama Pekerjaan wajib diisi' }, { status: 400 });
    }

    const parsedTargetPanjang =
      target_panjang_pipa !== null && target_panjang_pipa !== undefined && target_panjang_pipa !== ''
        ? parseFloat(target_panjang_pipa)
        : null;
    const projectStatus = status === 'selesai' ? 'selesai' : 'proses';

    await query(
      `UPDATE projects 
       SET nama_pekerjaan = ?,
           no_spp = ?,
           tanggal_spp = ?,
           waktu_pelaksanaan = ?,
           pelaksana = ?,
           pengawas_bagian = ?,
           kepala_seksi_bagian = ?,
           target_perencanaan = ?,
           target_panjang_pipa = ?,
           status = ?
       WHERE id = ?`,
      [
        nama_pekerjaan,
        no_spp || null,
        tanggal_spp || null,
        waktu_pelaksanaan ? parseInt(waktu_pelaksanaan, 10) : null,
        pelaksana || null,
        pengawas_bagian || null,
        kepala_seksi_bagian || null,
        target_perencanaan || null,
        !isNaN(parsedTargetPanjang) ? parsedTargetPanjang : null,
        projectStatus,
        id
      ]
    );

    return NextResponse.json({ success: true, message: 'Proyek berhasil diperbarui' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function DELETE(request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');

    if (!id) {
      return NextResponse.json({ error: 'ID proyek diperlukan' }, { status: 400 });
    }

    await query(`DELETE FROM projects WHERE id = ?`, [id]);
    return NextResponse.json({ success: true, message: 'Proyek berhasil dihapus' });
  } catch (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
