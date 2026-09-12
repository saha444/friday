import {
  Injectable,
  Logger,
  NotFoundException,
  BadRequestException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Octokit } from '@octokit/rest';
import { createAppAuth } from '@octokit/auth-app';
import { PrismaService } from '../../database/prisma.service';
import type { ConnectRepositoryDto } from './dto/connect-repository.dto';

/**
 * GithubService — All GitHub API calls centralized here.
 * Uses GitHub App installation tokens (not personal tokens) for repository access.
 * Personal GitHub OAuth token is used only for user-identity operations.
 */
@Injectable()
export class GithubService {
  private readonly logger = new Logger(GithubService.name);
  private readonly appOctokit: Octokit | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService,
  ) {
    const appId = config.get<string>('GITHUB_APP_ID');
    const privateKey = config.get<string>('GITHUB_PRIVATE_KEY');
    const clientId = config.get<string>('GITHUB_CLIENT_ID');
    const clientSecret = config.get<string>('GITHUB_CLIENT_SECRET');

    if (appId && privateKey) {
      this.appOctokit = new Octokit({
        authStrategy: createAppAuth,
        auth: {
          appId,
          privateKey: privateKey.replace(/\\n/g, '\n'), // Handle escaped newlines in env
          clientId,
          clientSecret,
        },
      });
      this.logger.log('GitHub App initialized');
    } else {
      this.logger.warn('GitHub App credentials not configured — GitHub features will be limited');
    }
  }

  /**
   * Get an installation-scoped Octokit instance for a repository.
   * Uses cached tokens from Redis where possible.
   */
  private async getInstallationOctokit(installationId: number): Promise<Octokit> {
    if (!this.appOctokit) {
      throw new BadRequestException('GitHub App not configured');
    }

    return new Octokit({
      authStrategy: createAppAuth,
      auth: {
        appId: this.config.get<string>('GITHUB_APP_ID'),
        privateKey: this.config.get<string>('GITHUB_PRIVATE_KEY', '').replace(/\\n/g, '\n'),
        installationId,
      },
    });
  }

  /**
   * Get an Octokit instance using the user's personal GitHub token.
   * Used for user-identity operations (not repository operations).
   */
  getUserOctokit(githubToken: string): Octokit {
    return new Octokit({ auth: githubToken });
  }

  /**
   * Connect a GitHub repository to a Band.
   * Requires the user to have already installed the GitHub App on the repo.
   */
  async connectRepository(bandId: string, dto: ConnectRepositoryDto) {
    // Check that the band doesn't already have a repository
    const existing = await this.prisma.gitRepository.findUnique({
      where: { bandId },
    });
    if (existing) {
      throw new BadRequestException('This Band already has a connected GitHub repository');
    }

    // Verify the repository exists (using user's personal token)
    let repoData: {
      id: number;
      owner: { login: string };
      name: string;
      full_name: string;
      default_branch: string;
      private: boolean;
      html_url: string;
    };
    try {
      const userOctokit = this.getUserOctokit(dto.githubToken);
      const response = await userOctokit.repos.get({
        owner: dto.owner,
        repo: dto.repo,
      });
      repoData = response.data;
    } catch (err) {
      throw new NotFoundException(
        `GitHub repository ${dto.owner}/${dto.repo} not found or inaccessible`,
      );
    }

    // Store repository in Friday's DB
    const repository = await this.prisma.gitRepository.create({
      data: {
        bandId,
        githubRepoId: repoData.id,
        owner: repoData.owner.login,
        name: repoData.name,
        fullName: repoData.full_name,
        defaultBranch: repoData.default_branch,
        isPrivate: repoData.private,
        htmlUrl: repoData.html_url,
        installationId: dto.installationId,
        syncedAt: new Date(),
      },
    });

    this.logger.log(`Repository ${repoData.full_name} connected to Band ${bandId}`);
    return repository;
  }

  /**
   * List files/directories at a path in the repository.
   */
  async getRepositoryContents(
    bandId: string,
    path: string = '',
    ref?: string,
  ) {
    const repo = await this.getRepoBand(bandId);
    if (!repo.installationId) {
      throw new BadRequestException('GitHub App not installed for this repository');
    }

    const octokit = await this.getInstallationOctokit(repo.installationId);
    const response = await octokit.repos.getContent({
      owner: repo.owner,
      repo: repo.name,
      path,
      ref: ref || repo.defaultBranch,
    });

    return response.data;
  }

  /**
   * Get file content (raw).
   */
  async getFileContent(bandId: string, filePath: string, ref?: string): Promise<string> {
    const repo = await this.getRepoBand(bandId);
    if (!repo.installationId) {
      throw new BadRequestException('GitHub App not installed for this repository');
    }

    const octokit = await this.getInstallationOctokit(repo.installationId);
    const response = await octokit.repos.getContent({
      owner: repo.owner,
      repo: repo.name,
      path: filePath,
      ref: ref || repo.defaultBranch,
    });

    const data = response.data as { type: string; content?: string; encoding?: string };
    if (data.type !== 'file' || !data.content) {
      throw new BadRequestException('Not a file');
    }

    return Buffer.from(data.content, (data.encoding as BufferEncoding) || 'base64').toString('utf-8');
  }

  /**
   * List branches for the connected repository.
   */
  async getBranches(bandId: string) {
    const repo = await this.getRepoBand(bandId);
    if (!repo.installationId) {
      throw new BadRequestException('GitHub App not installed');
    }

    const octokit = await this.getInstallationOctokit(repo.installationId);
    const response = await octokit.repos.listBranches({
      owner: repo.owner,
      repo: repo.name,
      per_page: 100,
    });

    // Sync to our DB
    await this.prisma.$transaction(
      response.data.map((branch) =>
        this.prisma.gitBranch.upsert({
          where: { repoId_name: { repoId: repo.id, name: branch.name } },
          create: {
            repoId: repo.id,
            name: branch.name,
            sha: branch.commit.sha,
            isDefault: branch.name === repo.defaultBranch,
          },
          update: {
            sha: branch.commit.sha,
          },
        }),
      ),
    );

    return response.data;
  }

  /**
   * List commits for a branch.
   */
  async getCommits(bandId: string, branch?: string, limit = 30) {
    const repo = await this.getRepoBand(bandId);
    if (!repo.installationId) {
      throw new BadRequestException('GitHub App not installed');
    }

    const octokit = await this.getInstallationOctokit(repo.installationId);
    const response = await octokit.repos.listCommits({
      owner: repo.owner,
      repo: repo.name,
      sha: branch || repo.defaultBranch,
      per_page: limit,
    });

    return response.data.map((commit) => ({
      sha: commit.sha,
      message: commit.commit.message,
      authorName: commit.commit.author?.name || 'Unknown',
      authorEmail: commit.commit.author?.email || '',
      committedAt: commit.commit.author?.date || new Date().toISOString(),
      htmlUrl: commit.html_url,
    }));
  }

  /**
   * List open Pull Requests.
   */
  async getPullRequests(bandId: string, state: 'open' | 'closed' | 'all' = 'open') {
    const repo = await this.getRepoBand(bandId);
    if (!repo.installationId) {
      throw new BadRequestException('GitHub App not installed');
    }

    const octokit = await this.getInstallationOctokit(repo.installationId);
    const response = await octokit.pulls.list({
      owner: repo.owner,
      repo: repo.name,
      state,
      per_page: 50,
    });

    return response.data;
  }

  /**
   * Create a new Pull Request.
   */
  async createPullRequest(
    bandId: string,
    title: string,
    body: string,
    head: string,
    base: string,
  ) {
    const repo = await this.getRepoBand(bandId);
    if (!repo.installationId) {
      throw new BadRequestException('GitHub App not installed');
    }

    const octokit = await this.getInstallationOctokit(repo.installationId);
    const response = await octokit.pulls.create({
      owner: repo.owner,
      repo: repo.name,
      title,
      body,
      head,
      base,
    });

    // Store PR in our DB
    await this.prisma.pullRequest.upsert({
      where: { repoId_githubPrId: { repoId: repo.id, githubPrId: response.data.id } },
      create: {
        repoId: repo.id,
        githubPrId: response.data.id,
        githubPrNumber: response.data.number,
        title: response.data.title,
        body: response.data.body || '',
        state: 'OPEN',
        headBranch: response.data.head.ref,
        baseBranch: response.data.base.ref,
        headSha: response.data.head.sha,
        isDraft: response.data.draft || false,
        htmlUrl: response.data.html_url,
        githubCreatedAt: new Date(response.data.created_at),
      },
      update: {},
    });

    return response.data;
  }

  /**
   * Get the connected repository for a Band.
   */
  async getRepoBand(bandId: string) {
    const repo = await this.prisma.gitRepository.findUnique({ where: { bandId } });
    if (!repo) {
      throw new NotFoundException('No GitHub repository connected to this Band');
    }
    return repo;
  }
}
