import React from 'react';
import CloudOffRoundedIcon from '@mui/icons-material/CloudOffRounded';
import HistoryRoundedIcon from '@mui/icons-material/HistoryRounded';

const AdminPage = () => (
  <div className="ui-page min-h-screen w-full">
    <main className="study-main min-h-screen px-4 pb-8 pt-6 sm:px-7 lg:px-8 lg:pt-8">
      <div className="mx-auto w-full max-w-[1080px]">
        <header className="mb-7">
          <h1 className="text-[32px] font-semibold leading-tight tracking-[-.03em]">Dashboard overview</h1>
          <p className="mt-2 text-[16px] text-[#60718B]">Platform activity and learner progress.</p>
        </header>

        <section className="ui-panel mb-5 p-5 sm:p-6" aria-labelledby="admin-analytics-title">
          <header className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 id="admin-analytics-title" className="text-[18px] font-semibold">Analytics</h2>
              <p className="mt-1 text-[14px] text-[#60718B]">Usage trends and learner performance</p>
            </div>
            <span className="inline-flex min-h-8 items-center gap-1.5 rounded-full bg-[#F4F7FC] px-3 text-[13px] font-semibold text-[#60718B]" role="status">
              <CloudOffRoundedIcon sx={{ fontSize: 15 }} />Not connected
            </span>
          </header>
          <div className="mt-4 divide-y divide-[#E2EAF5] border-y border-[#E2EAF5]">
            <div className="flex min-h-16 items-center justify-between gap-4 py-3">
              <div><h3 className="text-[15px] font-semibold">Platform activity</h3><p className="mt-0.5 text-[14px] text-[#60718B]">Questions, quizzes, and account activity</p></div>
              <span className="shrink-0 text-[14px] text-[#60718B]">No data yet</span>
            </div>
            <div className="flex min-h-16 items-center justify-between gap-4 py-3">
              <div><h3 className="text-[15px] font-semibold">Learning progress</h3><p className="mt-0.5 text-[14px] text-[#60718B]">Learner scores and study patterns</p></div>
              <span className="shrink-0 text-[14px] text-[#60718B]">No data yet</span>
            </div>
          </div>
        </section>

        <section className="ui-panel p-5 sm:p-6" aria-labelledby="admin-activity-title">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[#EAF2FC] text-[#2E69BF]">
              <HistoryRoundedIcon fontSize="small" />
            </span>
            <div>
              <h2 id="admin-activity-title" className="text-[16px] font-semibold">Recent activity</h2>
              <p className="mt-1 text-[14px] text-[#60718B]">Updates from across the platform</p>
            </div>
          </div>
          <div className="mt-5 flex min-h-28 items-center justify-center rounded-lg bg-[#F7FAFF] px-4 py-5 text-center">
            <p className="max-w-md text-[14px] leading-5 text-[#60718B]">There’s no live activity feed to display yet.</p>
          </div>
        </section>
      </div>
    </main>
  </div>
);

export default AdminPage;
