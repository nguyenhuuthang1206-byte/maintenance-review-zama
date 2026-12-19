import { buildModule } from '@nomicfoundation/hardhat-ignition/modules';

export default buildModule('MaintenanceReviewModule', (m) => {
  const review = m.contract('MaintenanceReview');
  return { review };
});
