/**
 * GudoLens Scene-to-Pose Advisor
 * Maps detected landscape/scenery traits + visual balance + light direction
 * into concrete model standing spots, pose cues, silhouettes, and camera recipes
 * (incorporating mobile framing/lighting techniques: 2x portrait compression,
 * ~30° low-angle tilt, 3x3 grid, AE/AF lock & EV control).
 */

export const SCENERY_PROFILES = {
  'sunset-sea': {
    id: 'sunset-sea',
    label: 'Biển / Hoàng hôn / Mặt nước',
    guideId: 'side-env',
    recommendedZoom: 2.0,
    recommendedEv: -0.3,
    cameraRecipe: 'Lùi 4–6m · Zoom 2x nén biển gần · Hạ góc 15–30° · Khóa AE/AF mặt mẫu, EV -0.3',
    poses: [
      {
        id: 'sea-3quarter',
        shortLabel: 'Quay 3/4',
        silhouette: 'three-quarter',
        standingSpot: 'Đứng tại ô vàng {SIDE_LABEL}, cách mép nước/lan can 1–2m, không che vùng nắng phản chiếu.',
        poseCue: 'Xoay người 45° hướng về mặt biển, cằm hơi nâng đón ánh sáng, 1 tay đút túi hoặc vén tóc nhẹ.',
      },
      {
        id: 'sea-walk',
        shortLabel: 'Bước dọc bờ',
        silhouette: 'walking',
        standingSpot: 'Đứng hơi lùi về sau trong ô {SIDE_LABEL} để lấy trọn đường chân trời và vệt sóng.',
        poseCue: 'Bước chậm song song mép nước, mắt nhìn xuống nhẹ hoặc ngoái 30° về phía ống kính (chụp liên tiếp).',
      },
      {
        id: 'sea-lookback',
        shortLabel: 'Ngoái đầu',
        silhouette: 'look-back',
        standingSpot: 'Đặt mẫu thấp ở 1/3 dưới khung ({SIDE_LABEL}) để khoe 2/3 bầu trời hoàng hôn phía trên.',
        poseCue: 'Quay 2/3 lưng về máy, tay thả lỏng tự nhiên, xoay nhẹ vai và ngoái đầu nhìn nghiêng 45°.',
      },
    ],
  },
  'mountain-nature': {
    id: 'mountain-nature',
    label: 'Núi đồi / Cây xanh thiên nhiên',
    guideId: 'travel-shot',
    recommendedZoom: 2.0,
    recommendedEv: 0.0,
    cameraRecipe: 'Đứng xa 5–8m · Zoom 2x kéo dãy núi/tán cây lại gần · Giữ máy 0° ngang eo mẫu',
    poses: [
      {
        id: 'mnt-small-big',
        shortLabel: 'Cảnh lớn',
        silhouette: 'look-back',
        standingSpot: 'Đứng gọn ở ô giữa-dưới (hoặc {SIDE_LABEL}), chừa toàn bộ 2/3 trên cho đỉnh núi và mây.',
        poseCue: 'Đứng thẳng hơi bước 1 chân lên trước, hai tay giang nhẹ hoặc đút túi nhìn về phía thung lũng.',
      },
      {
        id: 'mnt-side',
        shortLabel: 'Nghiêng 45°',
        silhouette: 'three-quarter',
        standingSpot: 'Đặt mẫu tại {SIDE_LABEL} hướng mặt nhìn qua khoảng trống núi/rừng bên đối diện.',
        poseCue: 'Thân xoay nghiêng 45° theo hướng mở của cảnh, khoanh tay thư giãn hoặc cầm mũ/kính nhẹ.',
      },
      {
        id: 'mnt-lean',
        shortLabel: 'Tựa lan can',
        silhouette: 'lean-rail',
        standingSpot: 'Nếu có lan can gỗ hoặc mỏm đá ở {SIDE_LABEL}, đứng tựa nhẹ vào làm điểm neo bố cục.',
        poseCue: 'Tựa hông nhẹ vào lan can, 1 chân bắt chéo phía trước cho dáng cao và tự nhiên.',
      },
    ],
  },
  'leading-path': {
    id: 'leading-path',
    label: 'Đường dẫn / Cầu / Lối đi hội tụ',
    guideId: 'leading-lines',
    recommendedZoom: 1.5,
    recommendedEv: 0.0,
    cameraRecipe: 'Hạ máy ngang hông/đùi (góc hơi ngửa) · Zoom 1x–1.5x để 2 mép đường vươn từ đáy vào mẫu',
    poses: [
      {
        id: 'path-walk',
        shortLabel: 'Bước giữa lối',
        silhouette: 'walking',
        standingSpot: 'Đứng gần điểm hội tụ tâm giữa khung, hai mép đường/cầu kẹp cân đối hai bên.',
        poseCue: 'Bước tự nhiên hướng về camera (hoặc bước chéo nhẹ), đánh tay thoải mái, mắt nhìn thẳng hoặc chếch 15°.',
      },
      {
        id: 'path-stand',
        shortLabel: 'Chân trước sau',
        silhouette: 'center-confident',
        standingSpot: 'Đặt bàn chân ngay trục dọc giữa khung, giữ khoảng trống phía trên đầu ~15%.',
        poseCue: 'Đứng chân trước mũi chân hướng máy, trọng tâm dồn chân sau, vai xoay nhẹ 30° tạo nét thon.',
      },
      {
        id: 'path-rail',
        shortLabel: 'Tựa thành cầu',
        silhouette: 'lean-rail',
        standingSpot: 'Đứng áp nhẹ sát mép đường/lan can bên {SIDE_LABEL}, hướng nhìn xuôi theo chiều sâu con đường.',
        poseCue: 'Đặt 1 tay lên thành lan can dẫn tầm nhìn theo đường thẳng, quay mặt nhẹ về camera.',
      },
    ],
  },
  'architecture-street': {
    id: 'architecture-street',
    label: 'Kiến trúc / Phố xá / Tòa nhà',
    guideId: 'side-env',
    recommendedZoom: 2.0,
    recommendedEv: 0.0,
    cameraRecipe: 'Giữ cân bằng 0.0° tuyệt đối tránh đổ nhà · Lùi 4–6m · Zoom 1.5x–2x cho đường thẳng chuẩn',
    poses: [
      {
        id: 'arch-street-walk',
        shortLabel: 'Street style',
        silhouette: 'walking',
        standingSpot: 'Đứng tại vạch {SIDE_LABEL} trước mảng tường/cổng thoáng, chừa 2/3 còn lại khoe khối kiến trúc.',
        poseCue: 'Sải bước ngang khung hình, áo khoác/tay chuyển động nhẹ, mặt xoay 30° nhìn hướng đi.',
      },
      {
        id: 'arch-center',
        shortLabel: 'Trục đối xứng',
        silhouette: 'center-confident',
        standingSpot: 'Nếu mặt tiền đối xứng, đứng chính giữa trục cửa/cột với máy đặt ngang ngực 0°.',
        poseCue: 'Đứng thẳng vững, 1 tay chỉnh cổ áo/đồng hồ hoặc đút túi quần, thần thái tự tin.',
      },
      {
        id: 'arch-lean',
        shortLabel: 'Tựa cột/tường',
        silhouette: 'lean-rail',
        standingSpot: 'Tựa vai hoặc lưng vào cột/bức tường ở ô {SIDE_LABEL}, tránh đứng chắn ngay chi tiết cửa đẹp.',
        poseCue: 'Tựa nhẹ 1 vai, co 1 gối đặt gót chân sát tường, đầu nghiêng nhẹ tránh nhìn đơ thẳng.',
      },
    ],
  },
  'cafe-indoor': {
    id: 'cafe-indoor',
    label: 'Quán Café / Nhà hàng / Đèn ấm',
    guideId: 'side-env',
    recommendedZoom: 2.0,
    recommendedEv: -0.2,
    cameraRecipe: 'Lùi 1 cánh tay (1.5–2m) · Bật 2x (hoặc Chân dung) · Hạ góc 30° · Khóa AE/AF mặt, EV -0.2',
    poses: [
      {
        id: 'cafe-sit',
        shortLabel: 'Ngồi 45°',
        silhouette: 'sit-cafe',
        standingSpot: 'Ngồi ở ô {SIDE_LABEL} cạnh cửa sổ hoặc nguồn đèn tạt 45°, tránh ngồi quay lưng trực diện đèn gắt.',
        poseCue: 'Ngồi xoay vai 45° so với bàn, hơi nghiêng người về trước, 1 tay chạm nhẹ ly nước hoặc chống cằm.',
      },
      {
        id: 'cafe-window',
        shortLabel: 'Đón sáng cửa',
        silhouette: 'three-quarter',
        standingSpot: 'Đứng/ngồi ở {SIDE_LABEL} hướng mặt về phía vùng sáng cửa sổ để tạo khối sáng tối mịn.',
        poseCue: 'Nghiêng mặt 3/4 hướng ra nguồn sáng, tay thả lỏng trên mặt bàn/ghế, biểu cảm thư giãn.',
      },
      {
        id: 'cafe-prop',
        shortLabel: 'Cầm ly/tựa bàn',
        silhouette: 'lean-rail',
        standingSpot: 'Đứng hoặc ngồi cạnh bàn ở {SIDE_LABEL}, đặt ly cà phê/đĩa món ở tiền cảnh thấp tạo lớp chiều sâu.',
        poseCue: 'Cầm nhẹ quai ly hoặc đặt khuỷu tay lên bàn, mắt nhìn chếch xuống món/ly nước thật tự nhiên.',
      },
    ],
  },
  'night-lights': {
    id: 'night-lights',
    label: 'Cảnh đêm / Đèn đường / Bokeh',
    guideId: 'portrait-2',
    recommendedZoom: 2.0,
    recommendedEv: -0.4,
    cameraRecipe: 'Zoom 2x nén đèn nền thành bokeh tròn · Hạ góc 30° · Khóa AE/AF vào da mặt, kéo EV -0.4',
    poses: [
      {
        id: 'night-lightface',
        shortLabel: 'Đón đèn mặt',
        silhouette: 'three-quarter',
        standingSpot: 'Đứng ở {SIDE_LABEL} cách dãy đèn nền phía sau tối thiểu 2–3m, đứng dưới ánh sáng bảng hiệu/đèn vàng dịu.',
        poseCue: 'Hơi ngẩng nhẹ cằm đón ánh sáng dịu trên mặt, xoay người 3/4 để vai thon và tách khỏi nền tối.',
      },
      {
        id: 'night-turn',
        shortLabel: 'Ngoái đầu đêm',
        silhouette: 'look-back',
        standingSpot: 'Đứng tại {SIDE_LABEL} nơi có dải đèn đường kéo sâu ở phía đối diện khung hình.',
        poseCue: 'Bước chậm rồi dừng ngoái đầu nhìn lại, 1 tay giữ nhẹ vạt áo hoặc túi xách.',
      },
      {
        id: 'night-lean',
        shortLabel: 'Tựa lan can',
        silhouette: 'lean-rail',
        standingSpot: 'Tựa nhẹ lan can/bờ kè tại {SIDE_LABEL}, giữ ánh đèn phản chiếu phía sau không cắt ngang đầu.',
        poseCue: 'Khuỷu tay đặt lên lan can, người hơi đổ về trước, nhìn lệch 20° khỏi ống kính.',
      },
    ],
  },
  'open-scenery': {
    id: 'open-scenery',
    label: 'Không gian mở / Sân vườn',
    guideId: 'side-env',
    recommendedZoom: 2.0,
    recommendedEv: 0.0,
    cameraRecipe: 'Lùi 4–5m · Bật 2x tách mẫu gọn · Đặt máy ngang ngực (hoặc hạ 30° tôn chân) · Lưới 3x3',
    poses: [
      {
        id: 'open-3q',
        shortLabel: 'Đứng 1/3',
        silhouette: 'three-quarter',
        standingSpot: 'Đứng trong ô vàng {SIDE_LABEL}, mắt chạm vạch 1/3 trên, chừa 2/3 khung còn lại cho nền thoáng.',
        poseCue: 'Xoay vai 30–45°, 1 chân bước nhẹ lên trước cho dáng mềm, 1 tay đút túi hoặc thả lỏng.',
      },
      {
        id: 'open-walk',
        shortLabel: 'Đi bộ nhẹ',
        silhouette: 'walking',
        standingSpot: 'Đi ngang qua khu vực {SIDE_LABEL} trên nền sạch ít chi tiết rối sau đầu.',
        poseCue: 'Bước đều tự nhiên, đầu xoay nhẹ về hướng máy ảnh, cười mỉm thả lỏng vai.',
      },
      {
        id: 'open-center',
        shortLabel: 'Toàn thân giữa',
        silhouette: 'center-confident',
        standingSpot: 'Đứng giữa trục khung khi nền phía sau cân đối, giữ mép chân sát vạch đáy (không cắt mắt cá).',
        poseCue: 'Đứng thẳng tự tin, chân trước hơi chùng gối, tay đặt tự nhiên ngang hông hoặc khoanh nhẹ.',
      },
    ],
  },
};

/**
 * Build a concrete placement box & pose recommendation tailored to the live or uploaded scenery.
 */
export function buildScenePosePlan(analysis, poseIdx = 0) {
  const {
    sceneryId = 'open-scenery',
    sceneryReason = '',
    leftWeight = 1,
    rightWeight = 1,
    brightZoneX = 0.5,
  } = analysis || {};

  const profile = SCENERY_PROFILES[sceneryId] || SCENERY_PROFILES['open-scenery'];

  // Decide best horizontal side for model so they don't block the busiest scenery / sun focal area
  let side = 'right';
  let sideLabel = '1/3 phải';
  let placementBox;
  let lookDir = 'left';

  if (sceneryId === 'leading-path') {
    side = 'center';
    sideLabel = 'giữa trục hội tụ';
    lookDir = 'front';
    placementBox = { x: 0.34, y: 0.28, w: 0.32, h: 0.62, label: 'Mẫu đứng ở điểm tụ' };
  } else if (sceneryId === 'mountain-nature' && (poseIdx % profile.poses.length) === 0) {
    side = 'center-low';
    sideLabel = '1/3 đáy giữa';
    lookDir = 'away';
    placementBox = { x: 0.36, y: 0.50, w: 0.28, h: 0.42, label: 'Mẫu đứng 1/3 đáy (Cảnh lớn)' };
  } else {
    // Place model on the calmer side, facing toward the brighter/busier scenic side
    const preferLeft = rightWeight > leftWeight * 1.12 || brightZoneX > 0.58;
    if (preferLeft) {
      side = 'left';
      sideLabel = '1/3 trái';
      lookDir = 'right';
      placementBox = { x: 0.12, y: 0.22, w: 0.34, h: 0.68, label: 'Mẫu đứng 1/3 trái (nhìn phải)' };
    } else {
      side = 'right';
      sideLabel = '1/3 phải';
      lookDir = 'left';
      placementBox = { x: 0.54, y: 0.22, w: 0.34, h: 0.68, label: 'Mẫu đứng 1/3 phải (nhìn trái)' };
    }
  }

  const safeIdx = ((poseIdx % profile.poses.length) + profile.poses.length) % profile.poses.length;
  const rawPose = profile.poses[safeIdx];
  const selectedPose = {
    ...rawPose,
    standingSpot: rawPose.standingSpot.replaceAll('{SIDE_LABEL}', sideLabel),
  };

  // Override center box when user picks center-confident pose on open/arch scenery
  if (selectedPose.silhouette === 'center-confident' && sceneryId !== 'leading-path') {
    side = 'center';
    sideLabel = 'trục giữa';
    lookDir = 'front';
    placementBox = { x: 0.30, y: 0.22, w: 0.40, h: 0.68, label: 'Mẫu đứng giữa (Toàn thân)' };
  }

  return {
    sceneryId: profile.id,
    sceneryLabel: profile.label,
    sceneryReason,
    sceneryMetrics: { leftWeight, rightWeight, brightZoneX },
    guideId: profile.guideId,
    side,
    sideLabel,
    lookDir,
    placementBox,
    poses: profile.poses.map((p) => ({
      ...p,
      standingSpot: p.standingSpot.replaceAll('{SIDE_LABEL}', sideLabel),
    })),
    selectedPoseIdx: safeIdx,
    selectedPose,
    recommendedZoom: profile.recommendedZoom,
    recommendedEv: profile.recommendedEv,
    cameraRecipe: profile.cameraRecipe,
  };
}
